"use client";

import posthog from "posthog-js";
import { useSession } from "@/src/lib/auth-client";
import { useEffect } from "react";

export function PostHogIdentify() {
  const { data: session, isPending, error } = useSession();

  useEffect(() => {
    if (session?.user) {
      posthog.identify(session.user.id);
    } else if (!isPending && !error && posthog._isIdentified()) {
      posthog.reset();
    }
  }, [session, isPending, error]);

  return null;
}
