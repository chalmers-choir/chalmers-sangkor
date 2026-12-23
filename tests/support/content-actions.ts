import { readFileSync } from "node:fs";
import { join } from "node:path";

type Unit =
  | "contacts"
  | "faqs"
  | "front-page"
  | "recruitment"
  | `choirs/${string}`
  | `announcements/${string}`;

type Write = { operation: string; expected: number; content?: unknown };

type Target = {
  base: string;
  cookie?: string;
  origin?: string;
  /** Next.js's `server-reference-manifest.json` for the running build. */
  manifest?: string;
};

const editors: Record<string, { page: string; write: string; read: string }> = {
  contacts: {
    page: "/admin/contacts/",
    write: "contactsAction",
    read: "reloadContacts",
  },
  faqs: { page: "/admin/faqs/", write: "faqsAction", read: "reloadFaqs" },
  "front-page": {
    page: "/admin/front-page/",
    write: "frontPageAction",
    read: "reloadFrontPage",
  },
  recruitment: {
    page: "/admin/recruitment/",
    write: "recruitmentAction",
    read: "reloadRecruitment",
  },
  choirs: {
    page: "/admin/pages/choirs/",
    write: "choirAction",
    read: "reloadChoir",
  },
  announcements: {
    page: "/admin/pages/announcements/",
    write: "announcementAction",
    read: "reloadAnnouncement",
  },
};

function builtManifest() {
  const directory = process.env.NEXT_DIST_DIR ?? ".next";
  return readFileSync(
    join(directory, "server/server-reference-manifest.json"),
    "utf8",
  );
}

/** Splits a React Flight stream into rows. Text rows (`T`) carry a byte length instead of a newline. */
function flightRows(bytes: Buffer) {
  const rows = new Map<string, string>();
  let at = 0;
  while (at < bytes.length) {
    const colon = bytes.indexOf(":", at);
    if (colon < 0) break;
    const id = bytes.toString("utf8", at, colon);
    let start = colon + 1;
    let end = bytes.indexOf("\n", start);
    if (bytes[start] === "T".charCodeAt(0)) {
      const comma = bytes.indexOf(",", start);
      const length = parseInt(bytes.toString("utf8", start + 1, comma), 16);
      start = comma + 1;
      end = start + length;
      rows.set(id, JSON.stringify("$" + bytes.toString("utf8", start, end)));
      at = end;
      continue;
    }
    if (end < 0) end = bytes.length;
    rows.set(id, bytes.toString("utf8", start, end));
    at = end + 1;
  }
  return rows;
}

/** The value a Server Action returned, read from its Flight response. */
function actionResult(bytes: Buffer) {
  const rows = flightRows(bytes);

  function revive(value: unknown): unknown {
    if (typeof value === "string" && value.startsWith("$")) {
      if (value.startsWith("$$")) return value.slice(1);
      if (value === "$undefined") return undefined;
      if (value.startsWith("$D")) return value.slice(2);
      const [id, ...path] = value.replace(/^\$@?/, "").split(":");
      return path.reduce<unknown>(
        (target, key) => (target as Record<string, unknown>)[key],
        row(id),
      );
    }
    if (Array.isArray(value)) return value.map(revive);
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, revive(entry)]),
      );
    return value;
  }

  function row(id: string) {
    const text = rows.get(id);
    if (text === undefined || text.startsWith("E"))
      throw new Error(`The Server Action failed: ${text}`);
    return revive(JSON.parse(text));
  }

  return revive(JSON.parse(rows.get("0")!).a);
}

/** React escapes a leading `$` in action arguments. */
function escaped(_: string, value: unknown) {
  return typeof value === "string" && value.startsWith("$")
    ? `$${value}`
    : value;
}

/**
 * Calls the editors' Server Actions over HTTP, exactly as the browser does.
 * Answers like a JSON endpoint: the action's result as the body, and the
 * status of an owner-facing error. A request the server turns away before the
 * action runs (no session, another origin) comes back as it was.
 */
export function contentActions({
  base,
  cookie = "",
  origin = base,
  manifest = builtManifest(),
}: Target) {
  const actions = new Map(
    Object.entries(
      JSON.parse(manifest).node as Record<string, { exportedName: string }>,
    ).map(([id, { exportedName }]) => [exportedName, id]),
  );

  async function call(page: string, action: string, args: unknown[]) {
    const id = actions.get(action);
    if (!id) throw new Error(`The build has no Server Action ${action}.`);

    const response = await fetch(new URL(page, base), {
      method: "POST",
      redirect: "manual",
      headers: {
        Accept: "text/x-component",
        "Content-Type": "text/plain;charset=UTF-8",
        "Next-Action": id,
        Cookie: cookie,
        Origin: origin,
      },
      body: JSON.stringify(args, escaped),
    });
    if (!response.headers.get("content-type")?.includes("text/x-component"))
      return response;

    const bytes = Buffer.from(await response.arrayBuffer());
    if (response.status >= 500)
      return new Response(bytes, { status: response.status });

    const result = actionResult(bytes);
    const status = (result as { status?: number } | null)?.status ?? 200;
    return Response.json(result ?? null, { status });
  }

  function editor(unit: Unit) {
    const [kind, id] = unit.split("/");
    const { page, ...names } = editors[kind];
    return {
      ...names,
      page: id ? `${page}${id}/` : page,
      args: id ? [id] : [],
    };
  }

  return {
    read(unit: Unit) {
      const { page, read, args } = editor(unit);
      return call(page, read, args);
    },
    write(unit: Unit, request: Write) {
      const { page, write, args } = editor(unit);
      return call(page, write, [...args, request]);
    },
    createAnnouncement(input: { title: string; slug: string }) {
      return call("/admin/pages/", "createAnnouncementAction", [input]);
    },
    deleteAnnouncement(id: string, expected: number) {
      return call(
        `/admin/pages/announcements/${id}/`,
        "deleteAnnouncementAction",
        [id, expected],
      );
    },
  };
}
