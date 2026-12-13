"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { recoverMissingAbout } from "./actions";

export function RecoverAbout() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    recoverMissingAbout()
      .then((result) => {
        if (!active) return;
        if (result && "error" in result) setFailed(true);
        else router.refresh();
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <p role="status">
      {failed
        ? "Det gick inte att återskapa utkastet. Ladda om sidan och försök igen."
        : "Ett saknat utkast återskapas. Vänta ett ögonblick."}
    </p>
  );
}
