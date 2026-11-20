import type { Metadata } from "next";

import { AdminLink } from "@/components/admin/AdminLink";
import { LogoutButton } from "@/components/admin/LogoutButton";

export const instant = false;

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="flex items-center justify-between gap-4 bg-black px-4 py-3 text-white sm:px-6">
        <AdminLink href="/" prefetch={false} className="font-heading text-lg">
          Chalmers Sångkör
        </AdminLink>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-white/70">Administration</span>
          <LogoutButton />
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
