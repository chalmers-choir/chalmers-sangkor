import { expect, test } from "bun:test";
import {
  recruitmentContract,
  validateRecruitmentPublication,
} from "../../src/features/recruitment/contract";
import { originalRecruitment } from "../../src/features/recruitment/seed";

test("joint recruitment accepts curated content and rejects unsafe application destinations", () => {
  expect(
    recruitmentContract.parse({ ...originalRecruitment, applicationUrl: "" })
      .status,
  ).toBe("closed");
  expect(() =>
    recruitmentContract.parse({
      ...originalRecruitment,
      applicationUrl: "javascript:alert(1)",
    }),
  ).toThrow();
});

test("both recruitment modes retain their own text and allow an unconfigured draft link", () => {
  const content = recruitmentContract.parse({
    ...originalRecruitment,
    status: "open",
    applicationText: "Apply now",
    applicationUrl: "",
    interestText: "",
    interestUrl: "https://example.org/interest",
  });
  expect(content.applicationText).toBe("Apply now");
  expect(content.interestText).toBe("");
  expect(content.interestUrl).toBe("https://example.org/interest");
});

test("publication requires the selected text and link", () => {
  const draft = recruitmentContract.parse({
    ...originalRecruitment,
    status: "open",
    applicationText: "",
    applicationUrl: "https://example.com/apply",
    interestText: "",
    interestUrl: "",
  });
  expect(() => validateRecruitmentPublication(draft)).toThrow();
  expect(() =>
    validateRecruitmentPublication({ ...draft, applicationText: "Apply" }),
  ).not.toThrow();
});
