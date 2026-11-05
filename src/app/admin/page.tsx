import Link from "@/app/admin/AdminLink";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

export default async function AdminPage() {
  await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <section className="admin-panel">
      <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
      <h1>Administrera webbplatsen</h1>
      <ul className="admin-sections">
        {[
          "Tillfällig banner",
          "Startsida",
          "Konserter",
          "Rekrytering",
          "Körer",
          "Kontakter",
          "Vanliga frågor",
          "Bilder",
        ].map((name) => (
          <li key={name}>
            <h2>{name}</h2>
            {name === "Tillfällig banner" ? (
              <Link href="/admin/banner/">Redigera banner →</Link>
            ) : name === "Startsida" ? (
              <Link href="/admin/front-page/">Redigera startsidan →</Link>
            ) : name === "Konserter" ? (
              <Link href="/admin/concert/">Redigera konsert →</Link>
            ) : name === "Rekrytering" ? (
              <Link href="/admin/recruitment/">Redigera rekrytering →</Link>
            ) : name === "Körer" ? (
              <Link href="/admin/choirs/">Redigera körer →</Link>
            ) : name === "Kontakter" ? (
              <Link href="/admin/contacts/">Redigera kontakter →</Link>
            ) : name === "Vanliga frågor" ? (
              <Link href="/admin/faqs/">Redigera vanliga frågor →</Link>
            ) : name === "Bilder" ? (
              <Link href="/admin/images/">Öppna bildbiblioteket →</Link>
            ) : (
              <p>Redigering kommer snart.</p>
            )}
          </li>
        ))}
      </ul>
      <Link className="admin-public-link" href="/" prefetch={false}>
        Visa den publika webbplatsen →
      </Link>
    </section>
  );
}
