"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import posthog from "posthog-js";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
  className?: string;
  external?: boolean;
  direction?: "forward" | "back";
  analyticsEvent?: "recruitment_application_started";
};

export function ActionLink({
  href,
  children,
  secondary,
  className,
  external,
  direction,
  analyticsEvent,
}: Props) {
  const classes = cn(
    buttonVariants({ variant: secondary ? "outline" : "default", size: "lg" }),
    "action-link",
    className,
  );
  const content = (
    <>
      {children}
      <ArrowUpRight size={18} aria-hidden="true" />
    </>
  );
  const capture = () => {
    if (analyticsEvent) posthog.capture(analyticsEvent);
  };

  return external || href.startsWith("mailto:") ? (
    <a href={href} className={classes} onClick={capture}>
      {content}
    </a>
  ) : (
    <Link
      href={href}
      prefetch={true}
      className={classes}
      onClick={capture}
      transitionTypes={direction ? [`nav-${direction}`] : undefined}
    >
      {content}
    </Link>
  );
}
