import type { Metadata } from "next";

import { AdminShell } from "@/components/admin/AdminShell";
import { EnvironmentBadge } from "@/components/EnvironmentBadge";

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
  return <AdminShell badge={<EnvironmentBadge />}>{children}</AdminShell>;
}
