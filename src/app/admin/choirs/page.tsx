import { AdminLink } from "@/components/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";
import { choirs } from "@/content/site";

export default async function ChoirsAdmin() {
  await requireWebsiteOwner(await headers()).catch((e) => {
    if (e instanceof AdminAccessError) redirect("/admin/login/");
    throw e;
  });
  return (
    <section className="admin-panel">
      <AdminLink href="/admin/">← Administration</AdminLink>
      <h1>Körer</h1>
      <ul className="admin-sections">
        {choirs.map((c) => (
          <li key={c.id}>
            <h2>{c.name}</h2>
            <AdminLink href={`/admin/choirs/${c.id}/`}>Redigera →</AdminLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
