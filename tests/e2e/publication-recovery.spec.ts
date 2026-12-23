import { expect, test, type Page } from "@playwright/test";
import { ownerContent, signIn as completeLogin } from "./sign-in";

async function signIn(page: Page) {
  await page.goto("/admin/login/");
  await completeLogin(page);
  await expect(page).toHaveURL(/\/admin\/$/);
}

// Fault-inject the result at the browser seam after the real Server Action commits.
async function loseFinalRead(
  page: Page,
  editorPath: RegExp,
  message: string,
  successMessage?: string,
) {
  let injected = false;
  await page.route(editorPath, async (route) => {
    if (injected || !route.request().headers()["next-action"])
      return route.fallback();
    const response = await route.fetch();
    const payload = await response.text();
    const body = payload.replace(
      /^([0-9a-f]+):\{.*"state":.*"message":.*\}$/m,
      (_, id: string) => {
        injected = true;
        return `${id}:${JSON.stringify({ refreshStatus: "unknown", message })}`;
      },
    );
    expect(body).not.toEqual(payload);
    if (successMessage) expect(payload).toContain(successMessage);
    const headers = response.headers();
    delete headers["content-encoding"];
    delete headers["content-length"];
    await route.fulfill({ response, headers, body });
  });
}

test("FAQ recovery reloads without losing local edits when the saved draft is unchanged", async ({
  page,
}) => {
  await signIn(page);
  const owner = await ownerContent(page);
  const initial = await (await owner.read("faqs")).json();
  const saved = await owner.write("faqs", {
    operation: "save",
    expected: initial.version,
    content: [
      ...initial.working,
      {
        id: crypto.randomUUID(),
        question: "Hur fungerar omladdning?",
        answer: "Sparat svar.",
      },
    ],
  });
  expect(saved.ok).toBe(true);
  await page.goto("/admin/faqs/");
  const savedMessage =
    "Publiceringen är sparad. Uppdateringens status är okänd.";
  await loseFinalRead(page, /\/admin\/faqs\/$/, savedMessage);
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    savedMessage,
  );
  const card = page.locator(".faq-editor-card").last();
  const answer = card.getByLabel("Svar", { exact: true });
  if (!(await answer.isVisible())) {
    await card.getByRole("button", { name: /Hur fungerar omladdning/ }).click();
  }
  await answer.fill("Mina lokala ändringar.");
  const save = page.getByRole("button", { name: "Spara utkast" });
  await expect(save).toBeDisabled();

  const reload = page.getByRole("button", { name: "Läs in senaste versionen" });
  let failures = 0;
  await page.route(/\/admin\/faqs\/$/, (route) => {
    if (failures || !route.request().headers()["next-action"])
      return route.fallback();
    failures++;
    return route.fulfill({ status: 503 });
  });
  await reload.click();
  await expect(page.getByText(/Dina ändringar finns kvar här/)).toBeVisible();
  await expect(answer).toHaveValue("Mina lokala ändringar.");
  await reload.click();
  await expect(reload).toHaveCount(0);
  await expect(answer).toHaveValue("Mina lokala ändringar.");
  await expect(save).toBeEnabled();
  const published = await (await owner.read("faqs")).json();
  expect(published.current.at(-1).question).toBe("Hur fungerar omladdning?");
});

test("the remaining editors report publication and reload with local edits intact", async ({
  page,
}) => {
  test.setTimeout(60000);
  await signIn(page);

  const standard =
    "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.";
  const unknown =
    "Publiceringen är sparad. Status för uppdatering av publika sidor är okänd.";
  const editors = [
    {
      path: "pages/about",
      edit: (text: string) => page.getByLabel("Sidans rubrik").fill(text),
    },
    {
      path: "banner",
      async edit(text: string) {
        await page.getByLabel("Text", { exact: true }).fill(text);
        await page.getByRole("switch", { name: "Visa bannern" }).check();
      },
    },
    {
      path: "pages/choirs/kk",
      edit: (text: string) =>
        page.getByLabel("Kort presentation", { exact: true }).fill(text),
    },
    {
      path: "contacts",
      async edit(text: string) {
        await page.getByRole("button", { name: "Redigera Bokning" }).click();
        await page.getByRole("dialog").getByLabel("Namn").fill(text);
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Klar" })
          .click();
      },
    },
    {
      path: "front-page",
      edit: () =>
        page.getByRole("button", { name: /^(Dölj|Visa) bokning$/ }).click(),
    },
    {
      path: "recruitment",
      edit: (text: string) =>
        page.getByLabel("Period eller termin", { exact: true }).fill(text),
    },
  ];

  for (const editor of editors) {
    await test.step(editor.path, async () => {
      const path = `/admin/${editor.path}/`;
      const marker = `Publiceringstest ${Date.now()}`;
      await page.goto(path);
      await editor.edit(marker);
      const save = page.getByRole("button", { name: "Spara utkast" });
      await save.click();
      const publish = page.getByRole("button", {
        name: "Publicera",
        exact: true,
      });
      await expect(publish).toBeEnabled();

      await loseFinalRead(page, new RegExp(`${path}$`), unknown, standard);
      await publish.click();
      const reload = page.getByRole("button", {
        name: "Läs in senaste versionen",
      });
      await expect(reload).toBeVisible();
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        unknown,
      );

      await editor.edit(`${marker} lokalt`);
      await expect(save).toBeDisabled();
      await reload.click();
      await expect(reload).toHaveCount(0);
      await expect(
        page.getByText("Osparade ändringar", { exact: true }),
      ).toBeVisible();
      await expect(save).toBeEnabled();
      if (editor.path === "banner") {
        const publicPage = await page.request.get("/konserter/");
        expect(await publicPage.text()).toContain(marker);
        await expect(page.getByLabel("Text", { exact: true })).toHaveValue(
          `${marker} lokalt`,
        );
      }
    });
  }
});
