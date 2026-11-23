"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import posthog from "posthog-js";

import { AdminLink } from "@/components/admin/AdminLink";
import { AdminPanel } from "@/components/admin/PublicationEditor";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ownerConcerts } from "@/features/concerts/server";
import { stockholmInput } from "@/features/concerts/time";

import { concertAction } from "./actions";

type Concerts = Awaited<ReturnType<typeof ownerConcerts>>;

const undated = "Utan datum";

/** Groups concerts by the year of their first performance, newest first. */
function byYear(concerts: Concerts) {
  const groups = new Map<string, Concerts>();
  for (const concert of concerts) {
    const date = concert.working.performances[0]?.date;
    const year = date ? stockholmInput(date).slice(0, 4) : undated;
    groups.set(year, [...(groups.get(year) ?? []), concert]);
  }

  return [...groups].sort(([a], [b]) =>
    a === undated ? 1 : b === undated ? -1 : b.localeCompare(a),
  );
}

function formatDates(concert: Concerts[number]) {
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const dates = new Set(
    concert.working.performances.map(({ date }) =>
      format.format(new Date(date)),
    ),
  );

  return [...dates].join(" · ") || "Datum saknas";
}

function status(concert: Concerts[number]) {
  if (!concert.current) return "Utkast";
  return concert.hidden ? "Dold" : "Publicerad";
}

export function ConcertCollection({ initial }: { initial: Concerts }) {
  return (
    <AdminPanel title="Konserter">
      <CreateConcert />
      {byYear(initial).map(([year, concerts]) => (
        <section key={year} aria-label={year} className="space-y-3">
          <h2 className="text-xl">{year}</h2>
          <ul className="space-y-3">
            {concerts.map((concert) => {
              const title = concert.working.title || "Namnlös konsert";

              return (
                <li key={concert.id}>
                  <Card size="sm" className="flex-row items-center gap-3 px-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-base">{title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {formatDates(concert)}
                      </p>
                    </div>
                    <ChoirDots choirs={concert.working.performingChoirs} />
                    <Badge
                      variant={
                        status(concert) === "Publicerad"
                          ? "secondary"
                          : "outline"
                      }
                    >
                      {status(concert)}
                    </Badge>
                    <AdminLink
                      href={`/admin/concerts/?id=${encodeURIComponent(concert.id)}`}
                      aria-label={`Redigera ${concert.working.title || "konsert"}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      Redigera
                    </AdminLink>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {!initial.length && (
        <p className="text-muted-foreground">Inga konserter ännu.</p>
      )}
    </AdminPanel>
  );
}

function CreateConcert() {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  function create() {
    setError("");
    start(async () => {
      try {
        const result = await concertAction({
          operation: "create",
          expected: 0,
          content: { title },
        });
        if ("error" in result) return setError(result.error);
        if (result.refreshStatus === "unknown") return setError(result.message);

        posthog.capture("concert_created");
        router.push(
          `/admin/concerts/?id=${encodeURIComponent(result.state.id)}`,
        );
      } catch {
        setError("Konserten kunde inte skapas. Försök igen.");
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden="true" />
        Skapa konsert
      </DialogTrigger>
      <DialogContent>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            create();
          }}
        >
          <DialogHeader>
            <DialogTitle>Skapa konsert</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="new-concert">Konsertens namn</FieldLabel>
            <Input
              id="new-concert"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={200}
            />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            Skapa konsert
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One dot per performing choir, in the choir's own color. */
function ChoirDots({ choirs }: { choirs: string[] }) {
  if (!choirs.length) return null;

  return (
    <div
      role="img"
      className="flex gap-1"
      aria-label={`Medverkande körer: ${choirs.map((choir) => choir.toUpperCase()).join(", ")}`}
    >
      {choirs.map((choir) => (
        <span
          key={choir}
          className="size-2.5 rounded-full"
          style={{ background: `var(--${choir})` }}
        />
      ))}
    </div>
  );
}
