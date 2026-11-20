import "server-only";

import {
  AdminAccessError,
  isSameOrigin,
  requireWebsiteOwner,
} from "@/lib/auth/server";
import { PublicationError } from "@/lib/publication/store";

/** Returns the message and status of an error the owner may see, or null. */
export function ownerFacingError(error: unknown) {
  if (error instanceof PublicationError || error instanceof AdminAccessError) {
    return { message: error.message, status: error.status };
  }

  if (error instanceof SyntaxError) {
    return { message: "Ogiltig begäran.", status: 400 };
  }

  return null;
}

/** Wraps an admin route handler: JSON on success, owner-facing errors as JSON. */
export function adminRoute<Args extends unknown[]>(
  handler: (request: Request, ...args: Args) => Promise<unknown>,
) {
  return async (request: Request, ...args: Args) => {
    try {
      return Response.json(await handler(request, ...args));
    } catch (error) {
      const known = ownerFacingError(error);
      if (!known) throw error;

      return Response.json({ error: known.message }, { status: known.status });
    }
  };
}

/** Reads the JSON body of an owner write after checking the session and origin. */
export async function readOwnerPost(request: Request): Promise<unknown> {
  await requireWebsiteOwner(request.headers);
  if (!isSameOrigin(request)) throw new AdminAccessError(403);

  return request.json();
}

/** Runs a Server Action, returning owner-facing errors as `{ error }`. */
export async function adminAction<Result>(
  run: () => Promise<Result>,
): Promise<Result | { error: string }> {
  try {
    return await run();
  } catch (error) {
    const known = ownerFacingError(error);
    if (!known) throw error;

    return { error: known.message };
  }
}
