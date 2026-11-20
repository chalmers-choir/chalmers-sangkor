import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AdminLink } from "@/components/admin/AdminLink";
import { AdminPanel } from "@/components/admin/PublicationEditor";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { choirs } from "@/content/site";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

export default async function ChoirsAdmin() {
  await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });

  return (
    <AdminPanel title="Körer">
      <ul className="space-y-3">
        {choirs.map((choir) => (
          <li key={choir.id}>
            <Card
              size="sm"
              className="flex-row items-center justify-between px-4"
            >
              <h2 className="text-lg">{choir.name}</h2>
              <AdminLink
                href={`/admin/choirs/${choir.id}/`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Redigera →
              </AdminLink>
            </Card>
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}
