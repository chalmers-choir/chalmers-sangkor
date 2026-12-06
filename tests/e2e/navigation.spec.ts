import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window {
    navigationTransitions: {
      types: string[];
      ready: boolean;
      error?: string;
    }[];
  }
}

const requestTimePaths = new Set([
  "/",
  "/konserter/",
  "/konserter/julkonsert-2026/",
  "/om-oss/",
  "/om-oss/kammarkoren/",
  "/om-oss/manskoren/",
  "/om-oss/damkoren/",
  "/kontakta-oss/",
  "/sok-till-koren/",
]);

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
  {
    path: "/konserter/julkonsert-2026/",
    heading: "Julkonsert med Chalmers Sångkör",
    source: "/konserter/",
  },
  { path: "/om-oss/kammarkoren/", heading: "Kammarkören" },
  { path: "/om-oss/manskoren/", heading: "Manskören" },
  { path: "/om-oss/damkoren/", heading: "Damkören" },
];

async function prepareDestinations(page: Page, source = "/") {
  const prepared = new Set<string>();
  const record = (request: import("@playwright/test").Request) => {
    const url = new URL(request.url());
    if (request.headers()["rsc"] === "1") prepared.add(url.pathname);
  };
  page.on("requestfinished", record);
  await page.goto(source);
  for (const path of destinations
    .map((destination) => destination.path)
    .filter((path) => !requestTimePaths.has(path))) {
    await expect
      .poll(() => prepared.has(path), {
        message: `Server payload for ${path} must finish prefetching`,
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
        ready: false,
        error: undefined as string | undefined,
      };
      window.navigationTransitions.push(observation);
      void transition.ready
        .then(() => {
          observation.ready = true;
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
    // Full Link prefetch may prepare a live concert in the background while a static page navigates.
    const path = new URL(request.url()).pathname;
    if (requestTimePaths.has(path) || /^\/konserter\/[^/]+\/$/.test(path))
      return route.continue();
    if (request.isNavigationRequest() || request.headers()["rsc"] === "1") {
      blocked.push(path);
      return route.abort();
    }
    return route.continue();
  });
  return blocked;
}

for (const destination of destinations) {
  test(`${requestTimePaths.has(destination.path) ? "live content" : "prepared"} navigation to ${destination.path}`, async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await observeTransitions(page);
    await prepareDestinations(page, destination.source);
    // Request-time content routes must be allowed to read the current publication.
    const blocked = requestTimePaths.has(destination.path)
      ? []
      : await blockUncachedNavigation(page);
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
        page.evaluate(
          (direction) =>
            window.navigationTransitions.some(
              (transition) =>
                transition.ready &&
                (!direction || transition.types.includes(direction)),
            ),
          destination.menu ? null : "nav-forward",
        ),
      )
      .toBe(true);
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

test("choir detail transition, in-app return, and browser history", async ({
  page,
}) => {
  await observeTransitions(page);
  await prepareDestinations(page, "/om-oss/");
  const blocked = await blockUncachedNavigation(page);
  await page.locator('main a[href="/om-oss/kammarkoren/"]').click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Kammarkören", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.navigationTransitions.some(
          (transition) =>
            transition.ready && transition.types.includes("nav-forward"),
        ),
      ),
    )
    .toBe(true);
  await expect(page).toHaveURL("/om-oss/kammarkoren/");
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Om kören", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "En kör att höra till." }),
  ).toBeVisible();
  await expect(page).toHaveURL("/om-oss/");
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  await page.goBack();
  await expect(page).toHaveURL("/om-oss/kammarkoren/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Kammarkören", exact: true }),
  ).toBeVisible();
  expect(blocked).toEqual([]);
});

test("home return and mobile browser canvas", async ({ page }) => {
  await prepareDestinations(page, "/kontakta-oss/");
  await page
    .getByRole("link", { name: "Chalmers Sångkör, startsida", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Röster som för oss samman." }),
  ).toBeVisible();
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
  await page.locator('main a[href="/konserter/"]').first().click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Vi ses framför scenen." }),
  ).toBeVisible();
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

test("main navigation does not fade page content", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    const native = document.startViewTransition.bind(document);
    document.startViewTransition = (options) => {
      const transition = native(options);
      void transition.ready.then(() => {
        document.documentElement.dataset.pageFade = String(
          document.getAnimations().some((animation) => {
            const effect = animation.effect as KeyframeEffect | null;
            return (
              /^::view-transition-(old|new)\(/.test(
                effect?.pseudoElement ?? "",
              ) &&
              effect
                ?.getKeyframes()
                .some((frame) => frame.opacity !== undefined)
            );
          }),
        );
      });
      return transition;
    };
  });
  await page.goto("/konserter/");
  const mobile = testInfo.project.name === "mobile";
  if (mobile) await page.getByRole("button", { name: "Öppna menyn" }).click();
  await page
    .getByRole("navigation", {
      name: mobile ? "Mobilnavigation" : "Huvudnavigation",
    })
    .getByRole("link", { name: "Boka & kontakta" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Vi hörs. Och gärna mer." }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-page-fade", "false");
});
