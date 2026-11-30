const PRIVATE_PREFIXES = ["/internal", "/api"];
const PUBLIC_API_PREFIXES = ["/api/paypal"];

export function isProtectedPath(pathname) {
  if (PUBLIC_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) {
    return false;
  }
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
}
