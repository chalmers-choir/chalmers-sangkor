import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { createDatabase } from "@/db/client";
import * as schema from "@/db/schema";

function configure() {
  const { DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL } = process.env;
  if (
    !DATABASE_URL ||
    !BETTER_AUTH_SECRET ||
    BETTER_AUTH_SECRET.length < 32 ||
    !BETTER_AUTH_URL
  )
    throw new Error(
      "Configure DATABASE_URL, BETTER_AUTH_URL and a random BETTER_AUTH_SECRET of at least 32 characters.",
    );
  const { db } = createDatabase(DATABASE_URL);
  const auth = betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema }),
    secret: BETTER_AUTH_SECRET,
    baseURL: BETTER_AUTH_URL,
    trustedOrigins: [new URL(BETTER_AUTH_URL).origin],
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    account: {
      accountLinking: { enabled: false, disableImplicitLinking: true },
    },
    session: {
      expiresIn: 60 * 60 * 8,
      updateAge: 60 * 30,
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: { "/sign-in/email": { window: 60, max: 12 } },
    },
  });
  return { auth, db };
}
let services: ReturnType<typeof configure> | undefined;
export function authServices() {
  return (services ??= configure());
}

export class AdminAccessError extends Error {
  constructor(public status: 401 | 403) {
    super(
      status === 401
        ? "Authentication required"
        : "Website permission required",
    );
  }
}
/** Call beside every protected read/write, including handlers and server actions. */
export async function requireWebsiteOwner(headers: Headers) {
  const { auth, db } = authServices();
  const session = await auth.api.getSession({
    headers,
    query: { disableCookieCache: true },
  });
  if (!session) throw new AdminAccessError(401);
  const [permission] = await db
    .select({ userId: schema.websiteAdministrator.userId })
    .from(schema.websiteAdministrator)
    .where(eq(schema.websiteAdministrator.userId, session.user.id))
    .limit(1);
  if (!permission) throw new AdminAccessError(403);
  return session;
}
