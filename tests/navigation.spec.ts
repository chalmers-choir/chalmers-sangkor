import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window {
    navigationTransitions: {
      types: string[];
      animations: string[];
      error?: string;
    }[];
  }
}

const destinations = [
  { path: "/konserter/", heading: "Vi ses framför scenen.", menu: "Konserter" },
  { path: "/om-oss/", heading: "En kör att höra till.", menu: "Om kören" },
  {
    path: "/kontakta-oss/",
    heading: "Vi hörs. Och gärna mer.",
    menu: "Boka & kontakta",
  },
  {
    path: "/sok-till-koren/",
    heading: "Din röst. Vår nästa klang.",
    menu: "Sjung med oss",
  },
  { path: "/konserter/julkonsert-2026/", heading: "Välkommen in i julvärmen." },
  { path: "/om-oss/kammarkorens-historia/", heading: "Kammarkören" },
  { path: "/om-oss/manskorens-historia/", heading: "Manskören" },
  { path: "/om-oss/damkorens-historia/", heading: "Damkören" },
];

async function prepareDestinations(page: Page, source = "/") {
  const prepared = new Set<string>();
  const record = (request: import("@playwright/test").Request) => {
    const path = new URL(request.url()).pathname;
    if (
      (path.includes("__PAGE__") || path.endsWith("/index.txt")) &&
      path.endsWith(".txt")
    ) {
      prepared.add(path.slice(0, path.lastIndexOf("/") + 1));
    }
  };
  page.on("requestfinished", record);
  await page.goto(source);
  for (const path of [
    "/",
    ...destinations.map((destination) => destination.path),
  ]) {
    await expect
      .poll(() => prepared.has(path), {
        message: `Static payload for ${path} must finish prefetching`,
      })
      .toBe(true);
  }
  await page.waitForLoadState("networkidle");
  page.off("requestfinished", record);
}

async function observeTransitions(page: Page) {
  await page.addInitScript(() => {
    window.navigationTransitions = [];
    const nativeTransition = document.startViewTransition.bind(document);
    document.startViewTransition = (options) => {
      const transition = nativeTransition(options);
      const observation = {
        types: Array.from(transition.types),
        animations: [] as string[],
        error: undefined as string | undefined,
      };
      window.navigationTransitions.push(observation);
      void transition.ready
        .then(() => {
          observation.animations = document
            .getAnimations()
            .map((animation) => (animation as CSSAnimation).animationName)
            .filter(Boolean);
        })
        .catch((error: Error) => {
          observation.error = error.message;
        });
      return transition;
    };
  });
}

async function blockUncachedNavigation(page: Page) {
  const blocked: string[] = [];
  // A cached destination must render even when no new route payload
  // or document can arrive. Images are allowed: they do not gate the content.
  await page.route("**/*", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.isNavigationRequest() || path.endsWith(".txt")) {
      blocked.push(path);
      return route.abort();
    }
    return route.continue();
  });
  return blocked;
}

for (const destination of destinations) {
  test(`prepared navigation to ${destination.path}`, async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await observeTransitions(page);
    await prepareDestinations(page);
    const blocked = await blockUncachedNavigation(page);
    if (destination.menu) {
      const mobile = testInfo.project.name === "mobile";
      if (mobile)
        await page.getByRole("button", { name: "Öppna menyn" }).click();
      await page
        .getByRole("navigation", {
          name: mobile ? "Mobilnavigation" : "Huvudnavigation",
        })
        .getByRole("link", { name: destination.menu, exact: true })
        .click();
    } else {
      await page.locator(`main a[href="${destination.path}"]`).first().click();
    }
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: destination.heading,
        exact: true,
      }),
    ).toBeVisible();
    await expect(page).toHaveURL(destination.path);
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.navigationTransitions.flatMap(
            (transition) => transition.animations,
          ),
        ),
      )
      .toContain(destination.menu ? "page-arrive" : "page-forward-in");
    expect(
      blocked,
      "Navigation must use already-prepared route payloads",
    ).toEqual([]);
    expect(errors).toEqual([]);
    expect(
      await page.evaluate(() =>
        window.navigationTransitions.filter((transition) => transition.error),
      ),
    ).toEqual([]);
  });
}

test("shared choir photo, in-app return, and browser history", async ({
  page,
}) => {
  await observeTransitions(page);
  await prepareDestinations(page, "/om-oss/");
  const blocked = await blockUncachedNavigation(page);
  await page.locator('main a[href="/om-oss/kammarkorens-historia/"]').click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Kammarkören", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.navigationTransitions
          .flatMap((transition) => transition.animations)
          .some((name) => name.includes("choir-photo-kk")),
      ),
    )
    .toBe(true);
  await page
    .locator(".breadcrumbs")
    .getByRole("link", { name: "Om kören", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "En kör att höra till." }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.navigationTransitions.flatMap(
          (transition) => transition.animations,
        ),
      ),
    )
    .toContain("page-back-in");
  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Kammarkören", exact: true }),
  ).toBeVisible();
  expect(blocked).toEqual([]);
});

test("home return and mobile browser canvas", async ({ page }) => {
  await prepareDestinations(page, "/kontakta-oss/");
  const blocked = await blockUncachedNavigation(page);
  await page
    .getByRole("link", { name: "Chalmers Sångkör, startsida", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Röster som för oss samman." }),
  ).toBeVisible();
  expect(blocked).toEqual([]);
  const canvas = await page.evaluate(() => ({
    html: getComputedStyle(document.documentElement).backgroundColor,
    body: getComputedStyle(document.body).backgroundColor,
    main: getComputedStyle(document.querySelector("main")!).backgroundColor,
    theme: document
      .querySelector('meta[name="theme-color"]')
      ?.getAttribute("content"),
    viewport: document
      .querySelector('meta[name="viewport"]')
      ?.getAttribute("content"),
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  expect(canvas.html).toBe("rgb(0, 0, 0)");
  expect(canvas.body).toBe("rgb(0, 0, 0)");
  expect(canvas.main).toBe("rgb(255, 255, 255)");
  expect(canvas.theme).toBe("#000000");
  expect(canvas.viewport).toContain("viewport-fit=cover");
  expect(canvas.overflow).toBe(false);
  await expect(page.locator(".hero-location, .hero-choirs")).toHaveCount(0);
  await expect(
    page.getByText("Musik blir större när vi delar den."),
  ).toHaveCount(0);
});

test("reduced motion keeps the destination immediately usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepareDestinations(page);
  const blocked = await blockUncachedNavigation(page);
  await page.locator('main a[href="/konserter/"]').first().click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Vi ses framför scenen." }),
  ).toBeVisible();
  expect(blocked).toEqual([]);
  const motion = await page.evaluate(() => ({
    preferred: matchMedia("(prefers-reduced-motion: reduce)").matches,
    duration: getComputedStyle(
      document.documentElement,
      "::view-transition-new(root)",
    ).animationDuration,
    delay: getComputedStyle(
      document.documentElement,
      "::view-transition-new(root)",
    ).animationDelay,
  }));
  expect(motion).toEqual({ preferred: true, duration: "0s", delay: "0s" });
});
