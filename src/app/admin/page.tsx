import Link from "@/app/admin/AdminLink";
import { Pencil } from "lucide-react";
import { headers } from "next/headers";
import {
  redirectForAdminAccess,
  requireWebsitePermission,
} from "@/lib/auth/server";

export default async function AdminPage() {
  const actor = await requireWebsitePermission(
    await headers(),
    "website.access",
  ).catch((error) => {
    redirectForAdminAccess(error);
  });
  const sections = [
    ["banner.manage", "Tillfällig banner", "/admin/banner/"],
    ["front-page.manage", "Startsida", "/admin/front-page/"],
    ["concert.manage", "Konserter", "/admin/concert/"],
    ["recruitment.manage", "Rekrytering", "/admin/recruitment/"],
    ["choir.manage", "Körer", "/admin/choirs/"],
    ["contacts.manage", "Kontakter", "/admin/contacts/"],
    ["faq.manage", "Vanliga frågor", "/admin/faqs/"],
    ["media.manage", "Bilder", "/admin/images/"],
  ] as const;
  return (
    <section className="admin-overview">
      <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
      <h1>Administrera webbplatsen</h1>
      <ul className="admin-sections">
        {sections.map(([permission, name, href]) =>
          actor.permissions.includes(permission) ? (
            <li key={permission}>
              <Link href={href}>
                <h2>{name}</h2>
                <Pencil aria-hidden="true" />
              </Link>
            </li>
          ) : null,
        )}
      </ul>
      <Link className="admin-public-link" href="/" prefetch={false}>
        Visa den publika webbplatsen →
      </Link>
    </section>
  );
}
