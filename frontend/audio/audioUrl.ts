/** Renew this long before expiry so a load does not start on a dying URL. */
export const AUDIO_URL_RENEW_SKEW_MS = 60_000;

export function shouldRenewAudioUrl(
  urlExpiresAt: string | undefined,
  now: number = Date.now(),
): boolean {
  if (!urlExpiresAt) {
    return true;
  }
  const expiresAt = Date.parse(urlExpiresAt);
  if (!Number.isFinite(expiresAt)) {
    return true;
  }
  return now >= expiresAt - AUDIO_URL_RENEW_SKEW_MS;
}
