export function userIdCognitoIdCacheKey(cognitoId: string) {
  return `cognito:${cognitoId}:user`;
}

export function userPopularSongsCacheKey(userId: number) {
  return `user:${userId}:popular-songs`;
}

export function userLikedSongsCacheKey(userId: number) {
  return `user:${userId}:liked-songs`;
}

export function userRecentUploadsCacheKey(userId: number) {
  return `user:${userId}:recent-uploads`;
}

export const LEADERBOARD_SONGS_KEY = "leaderboard:songs";
export const LEADERBOARD_VERSIONS_KEY = "leaderboard:versions";
export const LEADERBOARD_SEEDED_KEY = "leaderboard:seeded";
export const LEADERBOARD_DIRTY_KEY = "leaderboard:dirty";
