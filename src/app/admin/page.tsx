import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { AdminLink } from "@/components/admin/AdminLink";
import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Card } from "@/components/ui/card";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

const sections = [
  ["Tillfällig banner", "/admin/banner/"],
  ["Startsida", "/admin/front-page/"],
  ["Om Chalmers Sångkör", "/admin/about/"],
  ["Konserter", "/admin/concerts/"],
  ["Rekrytering", "/admin/recruitment/"],
  ["Körer", "/admin/choirs/"],
  ["Kontakter", "/admin/contacts/"],
  ["Vanliga frågor", "/admin/faqs/"],
  ["Bilder", "/admin/images/"],
] as const;

export default async function AdminPage() {
  await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });

  return (
    <AdminPanel
      title="Administrera webbplatsen"
      back={{ href: "/", label: "Visa den publika webbplatsen" }}
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {sections.map(([name, href]) => (
          <li key={name}>
            <Card
              size="sm"
              className="transition-colors has-[a:hover]:bg-muted"
            >
              <AdminLink
                href={href}
                className="flex items-center gap-2 px-4 font-medium"
              >
                {name}
                <ChevronRight
                  aria-hidden="true"
                  className="ml-auto size-4 text-muted-foreground"
                />
              </AdminLink>
            </Card>
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}
