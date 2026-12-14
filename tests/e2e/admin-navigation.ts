import type { Page } from "@playwright/test";

/** A link in the admin navigation. Narrow screens keep it behind the menu. */
export async function adminNavigationLink(page: Page, name: string) {
  const navigation = page.getByRole("navigation", { name: "Administration" });
  const menu = page.getByRole("button", { name: "Öppna menyn" });
  await navigation.or(menu).first().waitFor();
  if (await menu.isVisible()) await menu.click();
  return navigation.getByRole("link", { name, exact: true });
}
