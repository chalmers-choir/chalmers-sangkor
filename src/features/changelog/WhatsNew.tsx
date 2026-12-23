"use client";

import { useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";

import { AdminLink } from "@/components/admin/AdminLink";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { ReleaseNotes } from "./ReleaseNotes";
import type { Locale, Release } from "./releases";

/** The running release in each language the dialog can switch to. */
type Current = Record<Locale, Release>;

function hasRead(key: string, version: string) {
  try {
    return localStorage.getItem(key) === version;
  } catch {
    return false;
  }
}
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}

function HistoryLink({ className }: { className?: string }) {
  return (
    <AdminLink
      href="/changelog/"
      className={cn("underline underline-offset-4", className)}
    >
      Versionshistorik
    </AdminLink>
  );
}

export function WhatsNew({
  ownerId,
  current,
}: {
  ownerId: string;
  current?: Current;
}) {
  if (!current) return <HistoryLink className="mt-6 inline-block text-sm" />;
  return (
    <ReleaseDialog
      key={current.sv.version}
      ownerId={ownerId}
      current={current}
    />
  );
}

function ReleaseDialog({
  ownerId,
  current,
}: {
  ownerId: string;
  current: Current;
}) {
  const [locale, setLocale] = useState<Locale>("sv");
  const { version } = current.sv;
  const key = `website:news:${ownerId}`;
  const previouslyRead = useSyncExternalStore(
    subscribe,
    () => hasRead(key, version),
    () => true,
  );
  const [dismissed, setDismissed] = useState(false);
  const seen = previouslyRead || dismissed;
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(key, version);
    } catch {
      /* Keep the summary dismissed until the page closes. */
    }
  };
  return (
    <section aria-label="Nytt på webbplatsen" className="mt-6 text-sm">
      <Dialog
        onOpenChange={(open) => {
          if (open) dismiss();
        }}
      >
        <div
          className={
            seen
              ? "flex flex-wrap gap-4"
              : "relative rounded-2xl border bg-white p-4 pr-12"
          }
        >
          <DialogTrigger className="cursor-pointer font-semibold underline underline-offset-4">
            {!seen && (
              <span className="mr-2 inline-block size-2 rounded-full bg-[#526e55]">
                <span className="sr-only">Oläst</span>
              </span>
            )}
            Nytt på webbplatsen · v{version}
          </DialogTrigger>
          {!seen && (
            <>
              <p className="my-2">{current.sv.summary}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2"
                aria-label="Dölj sammanfattningen"
                onClick={dismiss}
              >
                <X aria-hidden="true" />
              </Button>
            </>
          )}
          <HistoryLink />
        </div>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {locale === "sv" ? "Nytt på webbplatsen" : "What’s new"}
            </DialogTitle>
          </DialogHeader>
          <ReleaseNotes release={current[locale]} />
          <div className="flex justify-between items-center">
            <AdminLink
              className="underline underline-offset-4"
              href={locale === "sv" ? "/changelog/" : "/changelog/?lang=en"}
            >
              {locale === "sv" ? "Versionshistorik" : "Changelog"}
            </AdminLink>
            <Button
              variant="outline"
              onClick={() => setLocale(locale === "sv" ? "en" : "sv")}
            >
              {locale === "sv" ? "English" : "Svenska"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
