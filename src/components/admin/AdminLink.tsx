"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function PendingIndicator() {
  const { pending } = useLinkStatus();
  return (
    <span
      className="admin-link-pending"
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
