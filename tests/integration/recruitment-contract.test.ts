import { expect, test } from "bun:test";
import { recruitmentContract } from "../../src/lib/recruitment/contract";
import { originalRecruitment } from "../../src/content/recruitment-import";

test("joint recruitment accepts curated content and rejects unsafe application destinations", () => {
  expect(
    recruitmentContract.parse({ ...originalRecruitment, applicationUrl: "" })
      .status,
  ).toBe("closed");
  expect(() =>
    recruitmentContract.parse({
      ...originalRecruitment,
      status: "open",
      applicationUrl: "",
    }),
  ).toThrow();
  expect(() =>
    recruitmentContract.parse({
      ...originalRecruitment,
      applicationUrl: "javascript:alert(1)",
    }),
  ).toThrow();
});
