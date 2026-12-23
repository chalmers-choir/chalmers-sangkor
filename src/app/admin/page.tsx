import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowUpRight, BarChart3, Link2 } from "lucide-react";

import { PublicationError } from "@/lib/publication/store";
import { AdminLink } from "@/components/admin/AdminLink";
import { WhatsNew } from "@/features/changelog/WhatsNew";
import { readReleases } from "@/features/changelog/releases";
import { LuciaSwitch } from "@/features/contacts/LuciaSwitch";
import { ownerContacts } from "@/features/contacts/server";
import { hubOidcSettings } from "@/lib/auth/hub-oidc-settings";
import { AdminAccessError, requireWebsiteOwner } from "@/lib/auth/server";

import { InitialSetup } from "./InitialSetup";

export default async function AdminPage() {
  const owner = await requireWebsiteOwner(await headers()).catch((error) => {
    if (error instanceof AdminAccessError) redirect("/admin/login/");
    throw error;
  });
  const hubConfigured = Boolean(hubOidcSettings());
  const contacts = await ownerContacts(await headers()).catch((error) => {
    if (error instanceof PublicationError && error.status === 404) return null;
    throw error;
  });

  const { current: sv } = readReleases("sv");
  const { current: en } = readReleases("en");
  const currentRelease = sv && en ? { sv, en } : undefined;

  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
        Översikt
      </h1>
      <p className="mt-2 text-[#697469]">
        Här får du en överblick över webbplatsen och dess kopplingar.
      </p>
      <WhatsNew current={currentRelease} ownerId={owner.actorId} />
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {contacts ? <LuciaSwitch initial={contacts} /> : <InitialSetup />}
        <section className="rounded-3xl border border-[#e0e3d9] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#edf2e8] text-[#526e55]">
              <BarChart3 size={21} />
            </span>
            <h2 className="font-heading text-xl font-semibold">
              Webbplatsstatistik
            </h2>
          </div>
          <p className="mt-5 text-sm leading-6 text-[#697469]">
            Besöksstatistik är inte ansluten ännu. Här kan vi visa besök och
            populära sidor när en statistikkälla finns.
          </p>
        </section>
        <section className="rounded-3xl border border-[#e0e3d9] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#edf2e8] text-[#526e55]">
              <Link2 size={21} />
            </span>
            <h2 className="font-heading text-xl font-semibold">CSK Hub</h2>
          </div>
          <p className="mt-5 text-sm font-medium">
            {hubConfigured
              ? "Inloggning är konfigurerad"
              : "Inloggning är inte konfigurerad"}
          </p>
          <p className="mt-2 text-sm leading-6 text-[#697469]">
            Konfigurationen visar inte om Hub är tillgänglig just nu. Ingen
            automatisk hälsokontroll är ansluten.
          </p>
        </section>
      </div>
      <h2 className="mt-10 font-heading text-2xl font-semibold">Gå vidare</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          [
            "Startsida",
            "/admin/front-page/",
            "Redigera webbplatsens första sida",
          ],
          [
            "Sidor",
            "/admin/pages/",
            "Om kören, delkörerna och tillfälliga sidor",
          ],
          ["Bilder", "/admin/images/", "Öppna bildbiblioteket"],
        ].map(([name, href, description]) => (
          <AdminLink
            key={href}
            href={href}
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#e0e3d9] bg-white p-5 hover:border-[#aabbaa]"
          >
            <span>
              <strong className="block text-sm">{name}</strong>
              <span className="mt-1 block text-xs text-[#697469]">
                {description}
              </span>
            </span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </AdminLink>
        ))}
      </div>
    </section>
  );
}
