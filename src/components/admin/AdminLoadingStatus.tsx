import { Loader2 } from "lucide-react";

export function AdminLoadingStatus({ message }: { message: string }) {
  return (
    <div
      className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 py-12 text-center text-sm text-muted-foreground"
      role="status"
    >
      <Loader2
        className="size-8 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p>{message}</p>
    </div>
  );
}
