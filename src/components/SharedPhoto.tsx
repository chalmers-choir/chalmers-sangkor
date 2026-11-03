import { ViewTransition } from "react";

/** The same photograph moves between its overview card and its detail page. */
export function SharedPhoto({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <ViewTransition
      name={name}
      default="none"
      share={{
        "nav-forward": "photo-morph",
        "nav-back": "photo-morph",
        default: "none",
      }}
    >
      {children}
    </ViewTransition>
  );
}
