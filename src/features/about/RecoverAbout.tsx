"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AdminLoadingStatus } from "@/components/admin/AdminLoadingStatus";
import { Alert, AlertDescription } from "@/components/ui/alert";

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

  if (failed) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-12">
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            Det gick inte att återskapa utkastet. Ladda om sidan och försök
            igen.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <AdminLoadingStatus message="Ett saknat utkast återskapas. Vänta ett ögonblick." />
  );
}
