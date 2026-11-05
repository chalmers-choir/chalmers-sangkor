import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";
import { LogoutButton } from "./LogoutButton";

export default async function AdminPage() {
  const session = await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  return (
    <section className="admin-panel">
      <div className="admin-top">
        <div>
          <p className="admin-eyebrow">Chalmers Sångkör · Administration</p>
          <h1>Administrera webbplatsen</h1>
          <p>{session.user.email}</p>
        </div>
        <LogoutButton />
      </div>
      <p className="admin-intro">
        Välkommen. Här samlas webbplatsens innehåll.
      </p>
      <ul className="admin-sections">
        {[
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
            {name === "Startsida" ? (
              <Link href="/admin/front-page/" prefetch={false}>
                Redigera startsidan →
              </Link>
            ) : name === "Konserter" ? (
              <Link href="/admin/concert/" prefetch={false}>
                Redigera konsert →
              </Link>
            ) : name === "Rekrytering" ? (
              <Link href="/admin/recruitment/" prefetch={false}>
                Redigera rekrytering →
              </Link>
            ) : name === "Körer" ? (
              <Link href="/admin/choirs/" prefetch={false}>
                Redigera körer →
              </Link>
            ) : name === "Kontakter" ? (
              <Link href="/admin/contacts/" prefetch={false}>
                Redigera kontakter →
              </Link>
            ) : name === "Vanliga frågor" ? (
              <Link href="/admin/faqs/" prefetch={false}>
                Redigera vanliga frågor →
              </Link>
            ) : name === "Bilder" ? (
              <Link href="/admin/images/" prefetch={false}>
                Öppna bildbiblioteket →
              </Link>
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
