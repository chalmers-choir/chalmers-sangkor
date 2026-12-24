"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import posthog, { type CaptureResult } from "posthog-js";

let initialized = false;

/** Query strings and search terms can say something about the visitor. The statistics don't need them. */
export function withoutPrivateDetails(event: CaptureResult | null) {
  if (!event) return null;

  const page = URL.parse(String(event.properties.$current_url));
  return {
    ...event,
    properties: {
      ...event.properties,
      $current_url: page ? page.origin + page.pathname : undefined,
      $referrer: undefined,
      ph_keyword: undefined,
    },
  };
}

export function PublicAnalytics({
  projectKey: key,
  host,
}: {
  projectKey?: string;
  host?: string;
}) {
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
        before_send: withoutPrivateDetails,
      });
      initialized = true;
    }

    lastPath.current = pathname;
    posthog.capture("$pageview");
  }, [pathname, key, host]);

  useEffect(() => {
    function trackClick(event: MouseEvent) {
      if (!initialized || window.location.pathname.startsWith("/admin")) return;
      if (!(event.target instanceof Element)) return;

      const link = event.target.closest<HTMLAnchorElement>(
        "a[data-analytics-event]",
      );
      if (!link) return;

      const name = link.dataset.analyticsEvent;
      if (name === "ticket_link_clicked") {
        posthog.capture(
          name,
          {
            concert_slug: link.dataset.analyticsSlug,
            placement: link.dataset.analyticsPlacement,
          },
          { transport: "sendBeacon", send_instantly: true },
        );
      } else if (
        name === "recruitment_link_clicked" ||
        name === "booking_email_clicked"
      ) {
        posthog.capture(
          name,
          { kind: link.dataset.analyticsKind },
          { transport: "sendBeacon", send_instantly: true },
        );
      }
    }

    document.addEventListener("click", trackClick);
    return () => document.removeEventListener("click", trackClick);
  }, []);

  return null;
}
