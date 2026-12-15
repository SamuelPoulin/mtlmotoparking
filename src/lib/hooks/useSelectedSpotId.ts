import { useSearchParams } from "next/navigation";

const SPOT_PARAM = "spotId";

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

// Shared links aren't flagged, so closing one can't go back off the site.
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
