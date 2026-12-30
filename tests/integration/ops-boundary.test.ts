import { expect, test } from "bun:test";

import { requireDisposableDatabase } from "./disposable";

requireDisposableDatabase();
const base = process.env.APP_ORIGIN!;

test("the production build registers canonical machine diagnostics and maintenance routes and disables them in disposable mode", async () => {
  for (const path of [
    "feature-health",
    "diagnostics",
    "diagnostics/storage",
    "diagnostics/storage-inventory",
    "maintenance",
  ]) {
    const response = await fetch(base + "/api/ops/" + path + "/", {
      redirect: "manual",
    });
    expect(response.status, path).toBe(503);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ code: "diagnostics_disabled" });
  }
  const command = await fetch(base + "/api/ops/maintenance/storage-cleanup/", {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  expect(command.status).toBe(503);
  expect(command.headers.get("cache-control")).toContain("no-store");
  expect(await command.json()).toEqual({ code: "diagnostics_disabled" });
  for (const method of ["POST", "HEAD", "DELETE"]) {
    const response = await fetch(
      base + "/api/ops/diagnostics/storage-inventory/",
      { method, redirect: "manual" },
    );
    expect(response.status, method).toBe(405);
  }
});
