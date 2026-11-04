import { requireDisposableDatabase } from "./disposable";
requireDisposableDatabase();
import { expect, test } from "bun:test";

test("owner creation requires explicit identity and reads its password from stdin", async () => {
  const child = Bun.spawn(
    [
      "bun",
      "scripts/owner.ts",
      "create",
      "owner@example.test",
      "--password-stdin",
    ],
    {
      stdin: new TextEncoder().encode("Disposable owner password 42!\n"),
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  const output =
    (await new Response(child.stdout).text()) +
    (await new Response(child.stderr).text());
  expect(output).not.toContain("Disposable owner password");
  expect(await child.exited, output).toBe(0);
  expect(output).toContain("Owner created");
});

test("setup refuses a second owner and recovery refuses an unrelated identity", async () => {
  for (const action of ["create", "reset-password"]) {
    const child = Bun.spawn(
      [
        "bun",
        "scripts/owner.ts",
        action,
        "another@example.test",
        "--password-stdin",
      ],
      {
        stdin: new TextEncoder().encode("Disposable second owner secret!\n"),
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const output =
      (await new Response(child.stdout).text()) +
      (await new Response(child.stderr).text());
    expect(await child.exited).toBe(1);
    expect(output).not.toContain("Disposable second owner secret");
    expect(output).toContain(
      action === "create" ? "Owner already exists" : "No matching owner",
    );
  }
});
