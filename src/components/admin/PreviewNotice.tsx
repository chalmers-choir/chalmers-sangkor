import type { ReactNode } from "react";

import { AdminLink } from "@/components/admin/AdminLink";

/** The bar above a private draft preview, linking back to its editor. */
export function PreviewNotice({
  title,
  backHref,
  children,
}: {
  title: string;
  backHref: string;
  children?: ReactNode;
}) {
  return (
    <aside
      aria-label="Förhandsvisning"
      className="sticky top-0 z-50 flex flex-wrap items-center gap-x-4 gap-y-1 bg-black px-4 py-2 text-sm text-white sm:px-6"
    >
      <strong>Förhandsvisning · {title}</strong>
      {children && <p className="text-white/70">{children}</p>}
      <AdminLink href={backHref} className="ml-auto underline">
        Tillbaka till redigeringen
      </AdminLink>
    </aside>
  );
}
