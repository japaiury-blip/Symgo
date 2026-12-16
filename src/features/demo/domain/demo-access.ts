// This only selects a synthetic UI, never grants a session or server permissions.
const previewHost = "id-preview--36e0ce83-742a-430b-8011-e9b724cbd684.lovable.app";

export function shouldOpenDemo(hostname: string, search: string) {
  const query = new URLSearchParams(search);
  if (query.has("code") || query.has("error") || query.has("error_code")) return false;
  if (query.get("demo") === "0") return false;
  return query.get("demo") === "1" || hostname.toLowerCase() === previewHost;
}
