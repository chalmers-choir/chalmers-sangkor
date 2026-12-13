"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

let initialized = false;

export function PublicAnalytics() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (
      !key ||
      !host ||
      !pathname ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      lastPath.current === pathname
    )
      return;

    if (!initialized) {
      posthog.init(key, {
        api_host: host,
        cookieless_mode: "always",
        person_profiles: "never",
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        disable_surveys: true,
        respect_dnt: true,
      });
      initialized = true;
    }

    lastPath.current = pathname;
    posthog.capture("$pageview", {
      $current_url: window.location.origin + pathname,
    });
  }, [pathname]);

  return null;
}
