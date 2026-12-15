import { useSearchParams } from "next/navigation";

const SPOT_PARAM = "spotId";

// `?spotId` is the single source of truth for the open spot. In-map changes go
// through the History API, which Next.js syncs with `useSearchParams` without
// refetching the page from the server.
export function useSelectedSpotId() {
  return Number(useSearchParams().get(SPOT_PARAM)) || null;
}

function urlWithSpot(spotId: number | null) {
  const url = new URL(window.location.href);
  if (spotId) {
    url.searchParams.set(SPOT_PARAM, String(spotId));
  } else {
    url.searchParams.delete(SPOT_PARAM);
  }
  return url;
}

// Entries pushed here are flagged so closing can go back to the entry without
// the spot. Shared links aren't flagged, so closing them doesn't leave the site.
const openedInApp = () => window.history.state?.spotOpenedInApp === true;

export function openSpot(spotId: number) {
  const state = { spotOpenedInApp: true };
  if (openedInApp()) {
    window.history.replaceState(state, "", urlWithSpot(spotId));
  } else {
    window.history.pushState(state, "", urlWithSpot(spotId));
  }
}

export function closeSpot() {
  if (openedInApp()) {
    window.history.back();
  } else {
    window.history.replaceState(null, "", urlWithSpot(null));
  }
}
