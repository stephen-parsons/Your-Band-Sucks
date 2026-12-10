import chalk from "chalk";
import type { Server as HttpServer, IncomingMessage } from "http";
import type { Duplex } from "stream";
import { parse as parseUrl } from "url";
import { WebSocket, WebSocketServer } from "ws";
import { resolveUserIdFromAccessToken } from "../auth/resolveUser";
import {
  isAllowedWebOrigin,
  isDesktopWebBrowser,
} from "../middleware/webAccess";
import { moduleLogger } from "../util/logger";
import { WsServerEvent } from "./events";

const WS_PATH = "/ws";
const PUBLIC_LEADERBOARD_WS_PATH = "/ws/leaderboard";
const PING_INTERVAL_MS = 30_000;

const hubLogger = moduleLogger("websocket/hub", { devOnly: false });

interface AuthenticatedSocket extends WebSocket {
  userId: number;
  isAlive: boolean;
}

interface PublicLeaderboardSocket extends WebSocket {
  isAlive: boolean;
}

const socketsByUserId = new Map<number, Set<AuthenticatedSocket>>();
const publicLeaderboardSockets = new Set<PublicLeaderboardSocket>();

let authWss: WebSocketServer | null = null;
let publicLeaderboardWss: WebSocketServer | null = null;
let pingInterval: ReturnType<typeof setInterval> | null = null;

function addToUserMap(socket: AuthenticatedSocket): void {
  let set = socketsByUserId.get(socket.userId);
  if (!set) {
    set = new Set();
    socketsByUserId.set(socket.userId, set);
  }
  set.add(socket);
}

function removeFromUserMap(socket: AuthenticatedSocket): void {
  const set = socketsByUserId.get(socket.userId);
  if (!set) {
    return;
  }
  set.delete(socket);
  if (set.size === 0) {
    socketsByUserId.delete(socket.userId);
  }
}

function cleanupAuthSocket(socket: AuthenticatedSocket): void {
  removeFromUserMap(socket);
}

function cleanupPublicSocket(socket: PublicLeaderboardSocket): void {
  publicLeaderboardSockets.delete(socket);
}

function sendJson(socket: WebSocket, event: WsServerEvent): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(event));
  }
}

function rejectUpgrade(
  socket: Duplex,
  statusCode: number,
  statusText: string,
): void {
  socket.write(
    `HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\n\r\n`,
  );
  socket.destroy();
}

export function broadcastToAll(event: WsServerEvent): void {
  if (!authWss) {
    return;
  }
  const recipientCount = authWss.clients.size;
  hubLogger.info(
    "broadcast",
    chalk.cyan(event.type),
    "→ authenticated clients",
    `(${recipientCount} socket${recipientCount === 1 ? "" : "s"})`,
  );
  for (const client of authWss.clients) {
    sendJson(client, event);
  }
}

export function getPublicLeaderboardClientCount(): number {
  return publicLeaderboardSockets.size;
}

export function broadcastToPublicLeaderboard(event: WsServerEvent): void {
  const recipientCount = publicLeaderboardSockets.size;
  if (recipientCount === 0) {
    return;
  }
  hubLogger.info(
    "broadcast",
    chalk.cyan(event.type),
    "→ public leaderboard room",
    `(${recipientCount} socket${recipientCount === 1 ? "" : "s"})`,
  );
  for (const client of publicLeaderboardSockets) {
    sendJson(client, event);
  }
}

export function sendToUser(userId: number, event: WsServerEvent): void {
  const sockets = socketsByUserId.get(userId);
  const recipientCount = sockets?.size ?? 0;
  hubLogger.info(
    "notify",
    chalk.cyan(event.type),
    "→ userId",
    chalk.cyan(userId),
    `(${recipientCount} socket${recipientCount === 1 ? "" : "s"})`,
  );
  if (!sockets || recipientCount === 0) {
    return;
  }
  for (const socket of sockets) {
    sendJson(socket, event);
  }
}

export interface WebSocketHealth {
  status: "HEALTHY" | "UNHEALTHY";
  path: string;
  publicLeaderboardPath: string;
  clients: number;
  users: number;
  publicLeaderboardClients: number;
}

/**
 * Reports whether the WebSocket server is attached and current connection counts.
 */
export function getWebSocketHealth(): WebSocketHealth {
  return {
    status: authWss && publicLeaderboardWss ? "HEALTHY" : "UNHEALTHY",
    path: WS_PATH,
    publicLeaderboardPath: PUBLIC_LEADERBOARD_WS_PATH,
    clients: authWss?.clients.size ?? 0,
    users: socketsByUserId.size,
    publicLeaderboardClients: publicLeaderboardSockets.size,
  };
}

async function authenticateUpgrade(
  request: IncomingMessage,
): Promise<number | null> {
  const { query } = parseUrl(request.url ?? "", true);
  const token = typeof query.token === "string" ? query.token : null;
  if (!token) {
    return null;
  }
  try {
    const { userId } = await resolveUserIdFromAccessToken(token);
    return userId;
  } catch (error) {
    hubLogger.error("WS auth failed:", error);
    return null;
  }
}

function handleAuthenticatedConnection(
  socket: WebSocket,
  request: IncomingMessage,
): void {
  void (async () => {
    const userId = await authenticateUpgrade(request);
    if (userId === null) {
      hubLogger.warn("Rejecting unauthenticated WS connection");
      socket.close(1008, "Unauthorized");
      return;
    }

    const authed = socket as AuthenticatedSocket;
    authed.userId = userId;
    authed.isAlive = true;
    addToUserMap(authed);

    hubLogger.info("WS connected for userId:", chalk.cyan(userId));

    authed.on("pong", () => {
      authed.isAlive = true;
    });

    authed.on("close", () => {
      cleanupAuthSocket(authed);
      hubLogger.info("WS disconnected for userId:", chalk.cyan(userId));
    });

    authed.on("error", (error: Error) => {
      hubLogger.error("WS socket error:", error);
      cleanupAuthSocket(authed);
    });
  })();
}

function handlePublicLeaderboardConnection(socket: WebSocket): void {
  const publicSocket = socket as PublicLeaderboardSocket;
  publicSocket.isAlive = true;
  publicLeaderboardSockets.add(publicSocket);

  hubLogger.info(
    "Public leaderboard WS connected",
    `(${publicLeaderboardSockets.size} total)`,
  );

  publicSocket.on("pong", () => {
    publicSocket.isAlive = true;
  });

  publicSocket.on("close", () => {
    cleanupPublicSocket(publicSocket);
    hubLogger.info(
      "Public leaderboard WS disconnected",
      `(${publicLeaderboardSockets.size} total)`,
    );
  });

  publicSocket.on("error", (error: Error) => {
    hubLogger.error("Public leaderboard WS error:", error);
    cleanupPublicSocket(publicSocket);
  });
}

/**
 * Attaches authenticated (`/ws`) and public leaderboard (`/ws/leaderboard`)
 * WebSocket rooms to the existing HTTP server.
 */
export function attachWebSocketServer(server: HttpServer): void {
  if (authWss || publicLeaderboardWss) {
    hubLogger.warn("WebSocket server already attached");
    return;
  }

  authWss = new WebSocketServer({ noServer: true });
  publicLeaderboardWss = new WebSocketServer({ noServer: true });

  authWss.on("connection", handleAuthenticatedConnection);
  publicLeaderboardWss.on("connection", handlePublicLeaderboardConnection);

  server.on(
    "upgrade",
    (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const { pathname } = parseUrl(request.url ?? "");

      if (pathname === WS_PATH && authWss) {
        authWss.handleUpgrade(request, socket, head, (ws) => {
          authWss?.emit("connection", ws, request);
        });
        return;
      }

      if (pathname === PUBLIC_LEADERBOARD_WS_PATH && publicLeaderboardWss) {
        const origin = request.headers.origin;
        const userAgent = request.headers["user-agent"];

        if (!isAllowedWebOrigin(origin)) {
          hubLogger.warn("Rejecting public WS with disallowed origin:", origin);
          rejectUpgrade(socket, 403, "Forbidden");
          return;
        }

        if (!isDesktopWebBrowser(userAgent)) {
          hubLogger.warn(
            "Rejecting public WS with unsupported User-Agent:",
            userAgent,
          );
          rejectUpgrade(socket, 403, "Forbidden");
          return;
        }

        publicLeaderboardWss.handleUpgrade(request, socket, head, (ws) => {
          publicLeaderboardWss?.emit("connection", ws, request);
        });
        return;
      }

      rejectUpgrade(socket, 404, "Not Found");
    },
  );

  pingInterval = setInterval(() => {
    if (authWss) {
      for (const client of authWss.clients) {
        const authed = client as AuthenticatedSocket;
        if (!authed.isAlive) {
          cleanupAuthSocket(authed);
          authed.terminate();
          continue;
        }
        authed.isAlive = false;
        authed.ping();
      }
    }

    for (const publicSocket of publicLeaderboardSockets) {
      if (!publicSocket.isAlive) {
        cleanupPublicSocket(publicSocket);
        publicSocket.terminate();
        continue;
      }
      publicSocket.isAlive = false;
      publicSocket.ping();
    }
  }, PING_INTERVAL_MS);

  server.on("close", () => {
    if (pingInterval) {
      clearInterval(pingInterval);
      pingInterval = null;
    }
  });

  console.info(
    "✅ WebSocket server attached at",
    chalk.green(WS_PATH),
    "and",
    chalk.green(PUBLIC_LEADERBOARD_WS_PATH),
  );
}
