import { connection } from "next/server";
import { Suspense } from "react";

import { cn } from "@/lib/utils";
import { websiteRuntime } from "@/lib/runtime";

const badges = {
  staging: {
    label: "STG",
    name: "Staging",
    color: "bg-[#fee685] text-[#461901]",
  },
  development: {
    label: "DEV",
    name: "Development",
    color: "bg-[#bedbff] text-[#162456]",
  },
  local: {
    label: "LOCAL",
    name: "Local",
    color: "bg-[#d4d4d4] text-[#171717]",
  },
};

/** Tells owners and developers which site they are on. Every CSK app has the same; production has none. */
export function EnvironmentBadge() {
  return (
    <Suspense fallback={null}>
      <RuntimeBadge />
    </Suspense>
  );
}

async function RuntimeBadge() {
  // One image runs in every environment, so wait for a request.
  await connection();
  const runtime = websiteRuntime();
  const environment = runtime.frameworkDevelopment
    ? "local"
    : runtime.reportedEnvironment;
  if (!isBadged(environment)) return null;

  const { label, name, color } = badges[environment];
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 font-sans text-xs font-semibold",
        color,
      )}
    >
      {label}
    </span>
  );
}

function isBadged(name: string | undefined): name is keyof typeof badges {
  return name !== undefined && Object.hasOwn(badges, name);
}
