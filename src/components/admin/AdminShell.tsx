"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CircleHelp,
  FileText,
  Image,
  LayoutDashboard,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";

import { AdminLink } from "@/components/admin/AdminLink";
import { LogoutButton } from "@/components/admin/LogoutButton";

const links = [
  ["Översikt", "/admin/", LayoutDashboard],
  ["Statistik", "/admin/statistics/", BarChart3],
  ["Startsida", "/admin/front-page/", LayoutDashboard],
  ["Sidor", "/admin/pages/", FileText],
  ["Rekrytering", "/admin/recruitment/", Users],
  ["Kontakter", "/admin/contacts/", Users],
  ["Vanliga frågor", "/admin/faqs/", CircleHelp],
  ["Bilder", "/admin/images/", Image],
  ["Tillfällig banner", "/admin/banner/", Settings],
] as const;

/** `badge` comes from the server, which knows the environment. */
export function AdminShell({
  badge,
  children,
}: {
  badge: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const login = pathname.replace(/\/$/, "") === "/admin/login";
  if (login)
    return (
      <main id="main" className="min-h-dvh bg-[#f5f5f0]">
        {children}
      </main>
    );

  return (
    <div className="min-h-dvh bg-[#f5f5f0] text-[#20251f] md:flex">
      <div className="flex items-center justify-between border-b border-[#dedfd6] bg-[#fafaf7] px-5 py-4 md:hidden">
        <div className="flex items-center gap-2">
          <AdminLink href="/admin/" className="font-heading font-semibold">
            Chalmers Sångkör
          </AdminLink>
          {badge}
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="admin-navigation"
          aria-label={open ? "Stäng menyn" : "Öppna menyn"}
          className="rounded-lg p-2 focus-visible:outline-2"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      <aside
        id="admin-navigation"
        className={`${open ? "block" : "hidden"} shrink-0 border-r border-[#dedfd6] bg-[#fafaf7] p-5 md:sticky md:top-0 md:block md:h-dvh md:w-64 md:overflow-y-auto`}
      >
        <div className="mb-9 flex items-center gap-2">
          <AdminLink
            href="/admin/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3"
          >
            <span
              className="grid size-10 place-items-center rounded-full bg-[#293e31] text-lg text-white"
              aria-hidden="true"
            >
              ♪
            </span>
            <span>
              <strong className="block text-sm">Chalmers Sångkör</strong>
            </span>
          </AdminLink>
          {badge}
        </div>
        <p className="mb-3 px-3 text-xs font-medium text-[#70786f]">Innehåll</p>
        <nav aria-label="Administration" className="space-y-1">
          {links.map(([label, href, Icon]) => {
            const active =
              href === "/admin/"
                ? pathname.replace(/\/$/, "") === "/admin"
                : pathname.startsWith(href.slice(0, -1));
            return (
              <AdminLink
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${active ? "bg-[#e9e8de] font-semibold text-[#20251f]" : "text-[#626c62] hover:bg-black/5"}`}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </AdminLink>
            );
          })}
        </nav>
        <div className="mt-8 border-t border-[#e5e6de] pt-5">
          <LogoutButton />
        </div>
      </aside>
      <div className="min-w-0 flex-1 bg-white">
        <header className="hidden h-20 items-center justify-end border-b border-[#dedfd6] px-10 md:flex">
          <AdminLink
            href="/"
            className="rounded-full border border-[#d8dbd1] bg-white px-5 py-2 text-sm font-medium hover:bg-[#f3f5ef]"
          >
            Visa webbplatsen ↗
          </AdminLink>
        </header>
        <main id="main">{children}</main>
      </div>
    </div>
  );
}
