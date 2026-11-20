"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function PendingIndicator() {
  const { pending } = useLinkStatus();
  return (
    <span
      className="ml-1.5 hidden size-3 shrink-0 animate-spin rounded-full motion-reduce:animate-none border-2 border-current border-t-transparent align-middle data-[pending=true]:inline-block"
      aria-hidden="true"
      data-pending={pending}
    />
  );
}

/** A link inside the admin area that shows a spinner while the next page loads. */
export function AdminLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <PendingIndicator />
    </Link>
  );
}
