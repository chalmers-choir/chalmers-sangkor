import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { PageList, PageRow } from "@/components/admin/PageList";
import { AdminPanel } from "@/components/admin/PublicationEditor";
import { choirs } from "@/content/site";
import { NewAnnouncement } from "@/features/announcements/NewAnnouncement";
import { ownerAnnouncements } from "@/features/announcements/server";
import { ownerAbout } from "@/features/about/server";
import { ownerChoir } from "@/features/choirs/server";
import { AdminAccessError } from "@/lib/auth/server";
import { pageStatus } from "@/lib/publication/status";
import { PublicationError } from "@/lib/publication/store";

export default async function PagesAdmin() {
  const h = await headers();
  const [about, choirStates, announcements] = await Promise.all([
    ownerAbout(h).catch(missingAsNull),
    Promise.all(choirs.map((choir) => ownerChoir(h, choir.id))),
    ownerAnnouncements(h),
  ]).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });

  return (
    <AdminPanel
      title="Sidor"
      description="Presentationen av kören och delkörerna, och tillfälliga sidor som visas under Aktuellt på startsidan."
    >
      <div className="space-y-10">
        <PageList title="Om kören">
          <PageRow
            title="Om Chalmers Sångkör"
            path="/om-oss/"
            href="/admin/pages/about/"
            status={about ? pageStatus(about) : "draft"}
          />
          {choirs.map((choir, index) => (
            <PageRow
              key={choir.id}
              title={choir.name}
              path={`/om-oss/${choir.aboutSlug}/`}
              href={`/admin/pages/choirs/${choir.id}/`}
              status={pageStatus(choirStates[index])}
            />
          ))}
        </PageList>

        <PageList
          title="Aktuellt"
          description="Tillfälliga sidor med en egen adress, till exempel ett jubileum eller en extra audition. Publicerade sidor visas som inlägg på startsidan."
          action={<NewAnnouncement />}
        >
          {announcements.length ? (
            announcements.map((announcement) => (
              <PageRow
                key={announcement.id}
                title={announcement.title}
                path={`/${announcement.slug}/`}
                href={`/admin/pages/announcements/${announcement.id}/`}
                status={announcement.status}
              />
            ))
          ) : (
            <li className="px-4 py-6 text-sm text-muted-foreground">
              Inga sidor ännu. Skapa en med Ny sida.
            </li>
          )}
        </PageList>
      </div>
    </AdminPanel>
  );
}

// A missing About draft is recovered when its editor opens.
function missingAsNull(error: unknown) {
  if (error instanceof PublicationError && error.status === 404) return null;
  throw error;
}
