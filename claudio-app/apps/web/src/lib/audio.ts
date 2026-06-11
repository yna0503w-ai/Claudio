export function toAbsoluteAudioUrl(url: string, baseUrl = window.location.href) {
  try {
    return new URL(url, baseUrl).toString();
  } catch {
    return url;
  }
}
