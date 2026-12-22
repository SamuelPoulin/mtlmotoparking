export const SIGN_IN_PATH = "/sign-in";
const RETURN_PARAM = "returnTo";
const BASE_URL = "http://localhost";

// Paths carry no locale, the i18n navigation helpers add it.
export function getReturnPath(searchParams: URLSearchParams) {
  const value = searchParams.get(RETURN_PARAM);
  if (!value?.startsWith("/") || !URL.canParse(value, BASE_URL)) return "/";

  const { origin, pathname, search, hash } = new URL(value, BASE_URL);
  // Dot segments can leave a protocol-relative path, e.g. "/.//example.com".
  const isExternal = origin !== BASE_URL || pathname.startsWith("//");
  if (isExternal || pathname === SIGN_IN_PATH) return "/";

  return `${pathname}${search}${hash}`;
}

export function getSignInHref(returnPath: string) {
  return { pathname: SIGN_IN_PATH, query: { [RETURN_PARAM]: returnPath } };
}
