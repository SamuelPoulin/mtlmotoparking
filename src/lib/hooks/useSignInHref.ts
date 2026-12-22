import { useSearchParams } from "next/navigation";

import { usePathname } from "@/src/i18n/navigation";
import {
  getReturnPath,
  getSignInHref,
  SIGN_IN_PATH,
} from "@/src/lib/return-path";

export function useSignInHref() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (pathname === SIGN_IN_PATH) {
    return getSignInHref(getReturnPath(searchParams));
  }

  const params = new URLSearchParams(searchParams);
  params.delete("error");
  params.delete("error_description");
  const query = params.toString();
  return getSignInHref(query ? `${pathname}?${query}` : pathname);
}
