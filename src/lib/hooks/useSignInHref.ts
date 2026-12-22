import { useSelectedSpotId } from "@/src/lib/hooks/useSelectedSpotId";

export function useSignInHref() {
  const spotId = useSelectedSpotId();
  return { pathname: "/sign-in", query: spotId ? { spotId } : {} };
}
