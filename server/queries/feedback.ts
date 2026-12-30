import { Prisma } from "../generated/prisma/client";
import { prisma } from "../prisma";
import { FEEDBACK_LIMITS } from "../util/sanitizeFeedback";

export const FEEDBACK_PAGE_SIZE = 20;

const UNIQUE_VIOLATION = "P2002";

const feedbackSelect = {
  id: true,
  body: true,
  createdAt: true,
  user: { select: { name: true, avatar: true } },
} satisfies Prisma.FeedbackSelect;

export type FeedbackResult = Prisma.FeedbackGetPayload<{
  select: typeof feedbackSelect;
}>;

export interface FeedbackPage {
  items: FeedbackResult[];
  nextCursor: number | null;
}

export type CreateFeedbackResult =
  | { status: "created"; feedback: FeedbackResult; remaining: number }
  | { status: "not_found" }
  | { status: "forbidden" }
  | { status: "limit_reached" };

export async function findSongOwnerId(songId: number): Promise<number | null> {
  const song = await prisma.song.findUnique({
    where: { id: songId },
    select: { userId: true },
  });
  return song?.userId ?? null;
}

/** Newest first. `cursor` is the id of the last item on the previous page. */
export async function listFeedback(
  songId: number,
  cursor?: number,
): Promise<FeedbackPage> {
  const rows = await prisma.feedback.findMany({
    where: cursor ? { songId, id: { lt: cursor } } : { songId },
    select: feedbackSelect,
    orderBy: { id: "desc" },
    take: FEEDBACK_PAGE_SIZE + 1,
  });
  const items = rows.slice(0, FEEDBACK_PAGE_SIZE);
  const hasMore = rows.length > FEEDBACK_PAGE_SIZE;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

export async function countRemainingFeedback(
  userId: number,
  songId: number,
): Promise<number> {
  const used = await prisma.feedback.count({ where: { userId, songId } });
  return Math.max(0, FEEDBACK_LIMITS.maxPerUserPerSong - used);
}

function findFreeSlot(used: number[]): number | null {
  for (let slot = 1; slot <= FEEDBACK_LIMITS.maxPerUserPerSong; slot++) {
    if (used.indexOf(slot) === -1) return slot;
  }
  return null;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_VIOLATION
  );
}

async function tryCreateFeedback(
  userId: number,
  songId: number,
  body: string,
): Promise<CreateFeedbackResult> {
  return prisma.$transaction(async (tx): Promise<CreateFeedbackResult> => {
    const song = await tx.song.findUnique({
      where: { id: songId },
      select: {
        userId: true,
        feedback: { where: { userId }, select: { slot: true } },
      },
    });
    if (!song) return { status: "not_found" };
    if (song.userId === userId) return { status: "forbidden" };

    const slot = findFreeSlot(song.feedback.map((row) => row.slot));
    if (slot === null) return { status: "limit_reached" };

    const feedback = await tx.feedback.create({
      data: { userId, songId, body, slot },
      select: feedbackSelect,
    });
    return {
      status: "created",
      feedback,
      remaining: FEEDBACK_LIMITS.maxPerUserPerSong - song.feedback.length - 1,
    };
  });
}

/**
 * The unique (userId, songId, slot) index keeps the per-user cap intact under
 * concurrent requests. A request that loses a race for a slot tries the next.
 */
export async function createFeedback(
  userId: number,
  songId: number,
  body: string,
): Promise<CreateFeedbackResult> {
  for (
    let attempt = 0;
    attempt <= FEEDBACK_LIMITS.maxPerUserPerSong;
    attempt++
  ) {
    try {
      return await tryCreateFeedback(userId, songId, body);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  return { status: "limit_reached" };
}
