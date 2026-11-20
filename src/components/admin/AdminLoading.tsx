import { Loader2 } from "lucide-react";

export default function AdminLoading() {
  return (
    <section
      className="flex items-center justify-center gap-2 py-24 text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      <span>Laddar sidan…</span>
    </section>
  );
}
