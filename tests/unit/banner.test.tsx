import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  bannerContract,
  bannerTextColor,
  defaultBanner,
} from "../../src/features/banner/contract";
import { TemporaryBanner } from "../../src/features/banner/TemporaryBanner";

describe("temporary banner", () => {
  test("validates enabled content and safe destinations", () => {
    expect(() =>
      bannerContract.parse({ ...defaultBanner, enabled: true }),
    ).toThrow();
    for (const url of [
      "javascript:alert(1)",
      "//evil.example",
      "/\\evil.example",
    ]) {
      expect(() => bannerContract.parse({ ...defaultBanner, url })).toThrow();
    }
    expect(
      bannerContract.parse({ ...defaultBanner, url: "/konserter/" }).url,
    ).toBe("/konserter/");
    expect(
      bannerContract.parse({ ...defaultBanner, url: "https://example.com" })
        .url,
    ).toBe("https://example.com");
  });
  test("chooses the higher contrast text color", () => {
    expect(bannerTextColor("#ffffff")).toBe("#000000");
    expect(bannerTextColor("#000000")).toBe("#ffffff");
    expect(bannerTextColor("#777777")).toBe("#000000");
  });
  test("renders a single accessible message with repeated visual copies", () => {
    expect(
      renderToStaticMarkup(<TemporaryBanner banner={defaultBanner} />),
    ).toBe("");
    const html = renderToStaticMarkup(
      <TemporaryBanner
        banner={{
          ...defaultBanner,
          enabled: true,
          text: "Hej",
          url: "/konserter/",
          scroll: true,
        }}
      />,
    );
    expect(html).toContain('href="/konserter/"');
    expect(html.match(/>Hej</g)?.length).toBe(16);
    expect(html).toContain('aria-hidden="true"');
  });
});
