import { AdminLink } from "@/components/admin/AdminLink";
import type { Metadata } from "next";
import { LogoutButton } from "@/components/admin/LogoutButton";
import "./admin.css";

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
    <>
      <header className="admin-brand">
        <AdminLink href="/" prefetch={false}>
          Chalmers Sångkör
        </AdminLink>
        <div className="admin-brand-actions">
          <span>Administration</span>
          <LogoutButton />
        </div>
      </header>
      <main id="main" className="admin-area">
        {children}
      </main>
    </>
  );
}
