import { ViewTransition } from "react";

/** Animates the changing page while the shared layout stays live and interactive. */
export function PageTransition({
  pageKey,
  children,
}: {
  pageKey: string;
  children: React.ReactNode;
}) {
  return (
    <ViewTransition
      key={pageKey}
      default="none"
      enter={{
        "nav-forward": "page-forward",
        "nav-back": "page-back",
        default: "page-enter",
      }}
      exit={{
        "nav-forward": "page-forward",
        "nav-back": "page-back",
        default: "page-exit",
      }}
    >
      <div className="page-content">{children}</div>
    </ViewTransition>
  );
}
