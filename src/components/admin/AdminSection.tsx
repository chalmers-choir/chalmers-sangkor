import type { ReactNode } from "react";

export function AdminSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#e0e5dc] bg-white">
      <h2 className="border-b border-[#edf0eb] px-4 py-3 text-sm font-semibold">
        {title}
      </h2>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}
