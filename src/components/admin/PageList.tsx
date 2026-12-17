import type { ReactNode } from "react";

import { AdminLink } from "@/components/admin/AdminLink";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { PageStatus } from "@/lib/publication/status";

const statusLabels: Record<PageStatus, string> = {
  published: "Publicerad",
  changes: "Opublicerade ändringar",
  draft: "Inte publicerad",
  hidden: "Dold",
};

/** A titled group of editable pages. */
export function PageList({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-heading text-xl font-semibold tracking-tight">
            {title}
          </h2>
          {description && (
            <p className="max-w-2xl text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      <ul className="divide-y overflow-hidden rounded-xl border border-[#e0e5dc] bg-white">
        {children}
      </ul>
    </section>
  );
}

export function PageRow({
  title,
  path,
  href,
  status,
}: {
  title: string;
  /** The page's public address. */
  path: string;
  /** The page's editor. */
  href: string;
  status: PageStatus;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <h3 className="font-sans text-sm font-semibold tracking-normal">
          {title}
        </h3>
        <p className="truncate text-xs text-muted-foreground">{path}</p>
      </div>
      <div className="flex items-center gap-3">
        <Badge variant={status === "published" ? "secondary" : "outline"}>
          {statusLabels[status]}
        </Badge>
        <AdminLink
          href={href}
          className={buttonVariants({ variant: "outline", size: "sm" })}
          aria-label={`Redigera ${title}`}
        >
          Redigera
        </AdminLink>
      </div>
    </li>
  );
}
