import { ArrowLeft, RefreshCw } from "lucide-react";
import { type ReactElement, useCallback, useEffect, useState } from "react";
import { API_URL } from "@/lib/config";

interface WebSocketHealth {
  status: "HEALTHY" | "UNHEALTHY";
  path: string;
  publicLeaderboardPath?: string;
  clients: number;
  users: number;
  publicLeaderboardClients?: number;
}

interface HealthResponse {
  status: "UP" | "DOWN";
  commit: string;
  redis?: "HEALTHY" | "UNHEALTHY";
  websocket?: WebSocketHealth;
  db?: {
    status: string;
    connections: number;
  };
}

const numberFormatter = new Intl.NumberFormat();
const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function StatusPill({
  ok,
  label,
}: {
  ok: boolean;
  label: string;
}): ReactElement {
  return (
    <span
      className={`inline-flex items-center gap-2 border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] ${
        ok
          ? "border-positive/50 bg-positive/10 text-positive"
          : "border-negative/50 bg-negative/10 text-negative"
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 ${ok ? "bg-positive" : "bg-negative"}`}
      />
      {label}
    </span>
  );
}

export function HealthPage(): ReactElement {
  const [data, setData] = useState<HealthResponse | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async (signal?: AbortSignal): Promise<void> => {
    setIsLoading(true);
    setError(null);
    const start = performance.now();

    try {
      const response = await fetch(`${API_URL}/health`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal,
      });

      const elapsed = Math.round(performance.now() - start);
      const body = (await response.json()) as HealthResponse;

      setHttpStatus(response.status);
      setLatencyMs(elapsed);
      setData(body);
      setCheckedAt(new Date());
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setHttpStatus(null);
      setLatencyMs(null);
      setData(null);
      setCheckedAt(new Date());
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the API health endpoint.",
      );
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchHealth(controller.signal);
    return () => {
      controller.abort();
    };
  }, [fetchHealth]);

  const isUp = data?.status === "UP";
  const homeHref = import.meta.env.BASE_URL;

  return (
    <div className="sb-grid-bg min-h-screen bg-obsidian text-bone">
      <header className="border-b border-hairline bg-obsidian/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <a
            href={homeHref}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-muted transition-colors duration-150 hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Back to Subband</span>
          </a>

          <button
            type="button"
            onClick={() => void fetchHealth()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 border border-hairline bg-surface px-3.5 py-2 font-mono text-xs uppercase tracking-[0.12em] text-bone transition-colors duration-150 hover:border-acid hover:text-acid disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>{isLoading ? "Checking…" : "Refresh"}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-acid">
              System Diagnostics
            </p>
            <h1 className="font-display text-4xl font-bold uppercase tracking-[-0.03em] text-bone">
              API Health
            </h1>
            <p className="mt-2 font-mono text-xs text-muted">
              {API_URL}/health
            </p>
          </div>

          <div aria-live="polite" className="flex flex-col items-start gap-2 sm:items-end">
            {isLoading && !data ? (
              <span className="font-mono text-xs uppercase tracking-[0.14em] text-muted">
                Checking…
              </span>
            ) : data ? (
              <StatusPill ok={isUp} label={`API ${data.status}`} />
            ) : (
              <StatusPill ok={false} label="Unreachable" />
            )}

            {checkedAt ? (
              <span className="font-mono text-[11px] tabular-nums text-muted">
                Checked {timeFormatter.format(checkedAt)}
                {latencyMs !== null ? ` · ${latencyMs} ms` : ""}
                {httpStatus !== null ? ` · HTTP ${httpStatus}` : ""}
              </span>
            ) : null}
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="border border-negative/50 bg-surface p-6"
          >
            <p className="font-mono text-xs uppercase tracking-[0.15em] text-negative">
              Request Failed
            </p>
            <p className="mt-2 text-sm text-bone">{error}</p>
          </div>
        ) : null}

        {data ? (
          <div className="grid gap-px bg-hairline sm:grid-cols-2">
            <section className="bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                  Service
                </h2>
                <StatusPill ok={isUp} label={data.status} />
              </div>
              <dl className="space-y-2 font-mono text-xs">
                <div className="flex justify-between">
                  <dt className="text-muted">Commit</dt>
                  <dd className="text-bone">{data.commit}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Latency</dt>
                  <dd className="tabular-nums text-bone">
                    {latencyMs !== null ? `${latencyMs} ms` : "—"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                  Redis
                </h2>
                <StatusPill
                  ok={data.redis === "HEALTHY"}
                  label={data.redis ?? "UNKNOWN"}
                />
              </div>
              <p className="font-mono text-xs text-muted">
                Leaderboard sorted sets &amp; feed cache.
              </p>
            </section>

            <section className="bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                  PostgreSQL
                </h2>
                <StatusPill
                  ok={data.db?.status === "UP"}
                  label={data.db?.status ?? "UNKNOWN"}
                />
              </div>
              <dl className="space-y-2 font-mono text-xs">
                <div className="flex justify-between">
                  <dt className="text-muted">Active Connections</dt>
                  <dd className="tabular-nums text-bone">
                    {data.db ? numberFormatter.format(data.db.connections) : "—"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                  WebSockets
                </h2>
                <StatusPill
                  ok={data.websocket?.status === "HEALTHY"}
                  label={data.websocket?.status ?? "UNKNOWN"}
                />
              </div>
              <dl className="space-y-2 font-mono text-xs">
                <div className="flex justify-between">
                  <dt className="text-muted">Authenticated Clients</dt>
                  <dd className="tabular-nums text-bone">
                    {data.websocket
                      ? numberFormatter.format(data.websocket.clients)
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Connected Users</dt>
                  <dd className="tabular-nums text-bone">
                    {data.websocket
                      ? numberFormatter.format(data.websocket.users)
                      : "—"}
                  </dd>
                </div>
                {data.websocket?.publicLeaderboardClients !== undefined ? (
                  <div className="flex justify-between">
                    <dt className="text-muted">Public Board Clients</dt>
                    <dd className="tabular-nums text-bone">
                      {numberFormatter.format(
                        data.websocket.publicLeaderboardClients,
                      )}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
