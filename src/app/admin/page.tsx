import { AdminLink } from "@/components/admin/AdminLink";
import { Pencil } from "lucide-react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

export default async function AdminPage() {
  await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <section className="admin-overview">
      <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
      <h1>Administrera webbplatsen</h1>
      <ul className="admin-sections">
        {[
          ["Tillfällig banner", "/admin/banner/"],
          ["Startsida", "/admin/front-page/"],
          ["Om Chalmers Sångkör", "/admin/about/"],
          ["Konserter", "/admin/concerts/"],
          ["Rekrytering", "/admin/recruitment/"],
          ["Körer", "/admin/choirs/"],
          ["Kontakter", "/admin/contacts/"],
          ["Vanliga frågor", "/admin/faqs/"],
          ["Bilder", "/admin/images/"],
        ].map(([name, href]) => (
          <li key={name}>
            <AdminLink href={href}>
              <h2>{name}</h2>
              <Pencil aria-hidden="true" />
            </AdminLink>
          </li>
        ))}
      </ul>
      <AdminLink className="admin-public-link" href="/" prefetch={false}>
        Visa den publika webbplatsen →
      </AdminLink>
    </section>
  );
}
