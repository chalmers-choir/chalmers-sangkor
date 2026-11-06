export type TestPrincipal = "admin" | "limited" | "user";

function cookieHeader(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1)[0])
    .join("; ");
}

export async function authorizeAs(
  principal: TestPrincipal = "admin",
  returnTo = "/admin/",
  permissionAgeSeconds = 0,
) {
  const base = process.env.WEBSITE_URL!;
  const started = await fetch(
    `${base}/api/auth/sign-in/?returnTo=${encodeURIComponent(returnTo)}`,
    { redirect: "manual" },
  );
  if (started.status !== 303)
    throw new Error("Website did not start Hub sign-in.");
  const transactionCookie = cookieHeader(started);
  const authorization = new URL(started.headers.get("location")!);
  authorization.searchParams.set("principal", principal);
  authorization.searchParams.set(
    "permission_age",
    String(permissionAgeSeconds),
  );
  const approved = await fetch(authorization, { redirect: "manual" });
  if (approved.status !== 302)
    throw new Error("Controlled issuer denied the test login.");
  const callback = await fetch(approved.headers.get("location")!, {
    headers: { Cookie: transactionCookie },
    redirect: "manual",
  });
  return callback;
}

export async function loginAs(
  principal: TestPrincipal = "admin",
  returnTo = "/admin/",
  permissionAgeSeconds = 0,
) {
  const callback = await authorizeAs(principal, returnTo, permissionAgeSeconds);
  if (callback.status !== 303)
    throw new Error(`Website callback failed (${callback.status}).`);
  const session = callback.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1)[0])
    .find((cookie) => cookie.includes("website-session="));
  if (!session) throw new Error("Website did not create a session cookie.");
  return session;
}

export async function startLogin(returnTo = "/admin/") {
  const base = process.env.WEBSITE_URL!;
  const started = await fetch(
    `${base}/api/auth/sign-in/?returnTo=${encodeURIComponent(returnTo)}`,
    { redirect: "manual" },
  );
  return {
    response: started,
    transactionCookie: cookieHeader(started),
    authorization: new URL(started.headers.get("location")!),
  };
}
