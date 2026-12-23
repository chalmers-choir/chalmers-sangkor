import { expect } from "bun:test";

const base = process.env.APP_ORIGIN!;
export const ownerEmail = "owner@example.test";

/** Issues a code through the owner CLI, exactly as an operator would. */
export async function ownerSignInCode() {
  const child = Bun.spawn(
    ["bun", "scripts/owner.ts", "sign-in-code", ownerEmail],
    { stdout: "pipe", stderr: "pipe" },
  );
  const output =
    (await new Response(child.stdout).text()) +
    (await new Response(child.stderr).text());
  expect(await child.exited, output).toBe(0);
  return /Sign-in code: (\S+)/.exec(output)![1];
}

export function postSignIn(code: string) {
  return fetch(`${base}/api/admin/sign-in/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ code }),
  });
}

export function cookieFrom(response: Response) {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
}

export async function signInOwner() {
  const response = await postSignIn(await ownerSignInCode());
  expect(response.status).toBe(200);
  return cookieFrom(response);
}
