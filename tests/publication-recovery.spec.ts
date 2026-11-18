import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/admin/login/");
  await page.getByLabel("E-postadress").fill("owner@example.test");
  await page
    .getByLabel("Lösenord", { exact: true })
    .fill("Disposable owner password 42!");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/$/);
}

async function read(page: Page, endpoint: string) {
  const response = await page.request.get(endpoint);
  expect(response.ok()).toBe(true);
  return response.json();
}

async function act(
  page: Page,
  endpoint: string,
  operation: string,
  expected: number,
  content?: unknown,
  id?: string,
) {
  const response = await page.request.post(endpoint, {
    headers: { Origin: new URL(page.url()).origin },
    data: { operation, expected, content, id },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()).state;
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
      /^([0-9a-f]+):\{"state":.*,"message":.*\}$/m,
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
  const endpoint = "/api/admin/faqs/";
  const initial = await read(page, endpoint);
  await act(page, endpoint, "save", initial.version, [
    ...initial.working,
    {
      id: crypto.randomUUID(),
      question: "Hur fungerar omladdning?",
      answer: "Sparat svar.",
    },
  ]);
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
  await page.route(
    /\/api\/admin\/faqs\/$/,
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await reload.click();
  await expect(page.getByText(/Dina ändringar finns kvar här/)).toBeVisible();
  await expect(answer).toHaveValue("Mina lokala ändringar.");
  await reload.click();
  await expect(reload).toHaveCount(0);
  await expect(answer).toHaveValue("Mina lokala ändringar.");
  await expect(save).toBeEnabled();
  expect((await read(page, endpoint)).current.at(-1).question).toBe(
    "Hur fungerar omladdning?",
  );
});

test("Concert recovery holds local edits until the editor resolves a draft conflict", async ({
  page,
}) => {
  await signIn(page);
  const endpoint = "/api/admin/concert/";
  const fixture = await read(page, endpoint);
  const created = await act(page, endpoint, "create", 0, {
    title: "Konsert för återhämtning",
  });
  const saved = await act(
    page,
    endpoint,
    "save",
    created.version,
    {
      ...fixture.current,
      title: created.working.title,
    },
    created.id,
  );
  const visible = await act(
    page,
    endpoint,
    "show",
    saved.version,
    undefined,
    created.id,
  );
  const query = `?id=${encodeURIComponent(created.id)}`;
  await page.goto(`/admin/concert/${query}`);
  await page.getByRole("button", { name: "Redigera Konsert" }).click();
  await page.getByLabel("Konsertens namn").fill("Min lokala konserttitel");
  await page.getByRole("button", { name: "Klar", exact: true }).click();

  const editorPath = /\/admin\/concert\/\?id=/;
  const savedMessage = "Ändringen är sparad. Uppdateringens status är okänd.";
  await loseFinalRead(page, editorPath, savedMessage);
  await page.getByRole("button", { name: "Dölj från webbplatsen" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    savedMessage,
  );
  const save = page.getByRole("button", { name: "Spara utkast" });
  await expect(save).toBeDisabled();

  const hidden = await read(page, endpoint + query);
  expect(hidden.hidden).toBe(true);
  expect(hidden.version).toBe(visible.version + 1);
  await act(
    page,
    endpoint,
    "save",
    hidden.version,
    {
      ...hidden.working,
      title: "En annan redaktörs titel",
    },
    created.id,
  );
  await page.getByRole("button", { name: "Läs in senaste versionen" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Det sparade utkastet har ändrats.",
  );
  await expect(page.getByText("Min lokala konserttitel")).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Visa på webbplatsen" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Behåll mina ändringar" }).click();
  await expect(save).toBeEnabled();
  await page.unroute(editorPath);
  await save.click();
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: "Visa på webbplatsen" }).click();
  await expect(
    page.getByRole("button", { name: "Dölj från webbplatsen" }),
  ).toBeVisible();
  const result = await read(page, endpoint + query);
  expect(result.current.title).toBe(visible.current.title);
  expect(result.working.title).toBe("Min lokala konserttitel");
});

test("the remaining editors preserve their publish messages and reload with local edits intact", async ({
  page,
}) => {
  test.setTimeout(60000);
  await signIn(page);

  const standard =
    "Publiceringen är sparad. Redan öppna sidor kan behöva laddas om.";
  const refreshRequested =
    "Publiceringen är sparad och uppdatering har begärts. Redan öppna besökarsidor kan behöva laddas om.";
  const unknown =
    "Publiceringen är sparad. Status för uppdatering av publika sidor är okänd.";
  const editors = [
    {
      path: "about",
      success:
        "Publiceringen är sparad. Ladda om öppna sidor för att se ändringen.",
      edit: (text: string) =>
        page.getByLabel("Om kören", { exact: true }).fill(text),
    },
    {
      path: "banner",
      success: standard,
      async edit(text: string) {
        await page.getByLabel("Text", { exact: true }).fill(text);
        await page.getByRole("switch", { name: "Visa bannern" }).check();
      },
    },
    {
      path: "choirs/kk",
      success: standard,
      edit: (text: string) =>
        page.getByLabel("Kort presentation · översiktskort").fill(text),
    },
    {
      path: "contacts",
      success: refreshRequested,
      edit: () =>
        page.getByRole("switch", { name: "Visa Lucia-varianten" }).click(),
    },
    {
      path: "front-page",
      success: standard,
      edit: () =>
        page.getByRole("button", { name: /^(Dölj|Visa) bokning$/ }).click(),
    },
    {
      path: "recruitment",
      success: refreshRequested,
      async edit(text: string) {
        await page
          .getByRole("button", { name: "Redigera period eller termin" })
          .click();
        await page
          .getByLabel("Period eller termin", { exact: true })
          .fill(text);
        await page.getByRole("button", { name: "Klar", exact: true }).click();
      },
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

      await loseFinalRead(
        page,
        new RegExp(`${path}$`),
        unknown,
        editor.success,
      );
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
