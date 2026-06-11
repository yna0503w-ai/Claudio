export const DEFAULT_WEB_URL = "http://localhost:5174";

export function resolveWebUrl(env = process.env) {
  const candidate = env.CLAUDIO_WEB_URL?.trim() || DEFAULT_WEB_URL;

  try {
    return new URL(candidate).toString();
  } catch {
    return new URL(DEFAULT_WEB_URL).toString();
  }
}
