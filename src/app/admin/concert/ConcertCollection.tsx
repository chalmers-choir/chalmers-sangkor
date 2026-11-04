"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ownerConcerts } from "@/lib/concerts/server";
import { concertAction } from "./actions";
export function ConcertCollection({
  initial,
}: {
  initial: Awaited<ReturnType<typeof ownerConcerts>>;
}) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <section className="admin-panel">
      <Link href="/admin/" prefetch={false}>
        ← Administration
      </Link>
      <h1>Konserter</h1>
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          start(async () => {
            const result = await concertAction("create", 0, { title });
            if ("error" in result) setError(result.error);
            else
              router.push(
                `/admin/concert/?id=${encodeURIComponent(result.state.id)}`,
              );
          });
        }}
      >
        <label htmlFor="new-concert">Konsertens namn</label>
        <input
          id="new-concert"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
        />
        <button className="admin-button" disabled={pending}>
          Skapa konsert
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
      <ul className="admin-sections">
        {initial.map((state) => (
          <li key={state.id}>
            <h2>{state.working.title || "Namnlös konsert"}</h2>
            <p>
              {!state.current ? "Utkast" : state.hidden ? "Dold" : "Publicerad"}
            </p>
            <Link
              href={`/admin/concert/?id=${encodeURIComponent(state.id)}`}
              prefetch={false}
            >
              Redigera {state.working.title || "konsert"} →
            </Link>
          </li>
        ))}
      </ul>
      {!initial.length && <p>Inga konserter ännu.</p>}
    </section>
  );
}
