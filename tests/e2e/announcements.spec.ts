import { expect, test } from "@playwright/test";

import { adminNavigationLink } from "./admin-navigation";
import { signIn } from "./sign-in";

test("owner writes, publishes and removes an Announcement", async ({
  page,
}, info) => {
  const title = `Öppen repetition ${info.project.name} ${Date.now()}`;

  await page.goto("/admin/login/");
  await signIn(page);
  await (await adminNavigationLink(page, "Sidor")).click();
  await page.getByRole("button", { name: "Ny sida" }).click();
  await page.getByLabel("Rubrik").fill(title);
  const slug = await page.getByLabel("Adress").inputValue();
  expect(slug).toMatch(/^oppen-repetition-/);
  await page.getByRole("button", { name: "Skapa sida" }).click();

  // Markdown shortcuts and the toolbar both format the text.
  const body = page.getByRole("textbox", { name: "Text" });
  await body.click();
  await page.keyboard.type("## Välkommen att lyssna");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Vi öppnar dörrarna för ");
  await page.getByRole("button", { name: "Fetstil (⌘B)" }).click();
  await page.keyboard.type("alla nyfikna");
  await expect(body.getByRole("heading", { level: 2 })).toHaveText(
    "Välkommen att lyssna",
  );
  await expect(body.locator("strong")).toHaveText("alla nyfikna");

  // An image goes in at the cursor, here after the bold words.
  await page.getByRole("button", { name: "Bild", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Lägg till bild" });
  await dialog.getByRole("radio").first().click();
  await dialog.getByRole("button", { name: "Höger" }).click();
  await dialog.getByRole("button", { name: "Lägg till" }).click();
  await expect(body.locator("figure.rich-figure-right")).toBeVisible();
  await expect(body).toBeFocused();

  // Pasted Markdown keeps its structure.
  await page.keyboard.press("Enter");
  await body.evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      "text/plain",
      "# Program\n\n- **Bach**: Motett\n- [Biljetter](https://example.com/)\n\n> Välkommen",
    );
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(body.getByRole("heading", { name: "Program" })).toBeVisible();
  await expect(body.getByRole("link", { name: "Biljetter" })).toHaveAttribute(
    "href",
    "https://example.com/",
  );

  // ⌘K links the selected words and gives the text its focus back.
  await page.keyboard.type(" boka här");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ControlOrMeta+k");
  const linkDialog = page.getByRole("dialog", { name: "Lägg till länk" });
  await linkDialog.getByLabel("Länkadress").fill("chalmers.se");
  await linkDialog.getByRole("button", { name: "Spara länk" }).click();
  await expect(body).toBeFocused();
  await expect(body.getByRole("link", { name: "här" })).toHaveAttribute(
    "href",
    "https://chalmers.se",
  );

  await page.getByRole("button", { name: "Spara utkast" }).click();
  await expect(page.getByRole("status")).toHaveText("Utkast sparat.");
  await page.getByRole("button", { name: "Publicera", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Publiceringen är sparad",
  );

  await page.goto(`/${slug}/`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(
    page.getByRole("heading", { name: "Välkommen att lyssna" }),
  ).toBeVisible();
  await expect(page.locator("figure.rich-figure-right img")).toBeVisible();
  await expect(page.getByRole("link", { name: "här" })).toHaveAttribute(
    "href",
    "https://chalmers.se",
  );
  await page.screenshot({
    path: `.local/screenshots/${info.project.name}-announcement.png`,
    fullPage: true,
  });

  await page.goto("/");
  await expect(
    page.getByRole("link", { name: new RegExp(title) }),
  ).toBeVisible();

  await page.goto("/admin/pages/");
  await page.getByRole("link", { name: `Redigera ${title}` }).click();
  await page.getByRole("button", { name: "Ta bort sidan" }).click();
  await page.getByRole("button", { name: "Ta bort", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/$/);
  expect((await page.request.get(`/${slug}/`)).status()).toBe(404);
});
