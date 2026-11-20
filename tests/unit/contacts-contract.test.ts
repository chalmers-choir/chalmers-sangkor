import { expect, test } from "bun:test";
import {
  contactsContract,
  bookingContact,
} from "../../src/features/contacts/contract";
import { originalContacts } from "../../src/features/contacts/seed";

test("booking follows purpose after reordering and rejects ambiguous or unsafe contacts", () => {
  const reordered = contactsContract.parse([...originalContacts].reverse());
  expect(bookingContact(reordered).email).toBe(
    "gigmastare@choir.chs.chalmers.se",
  );
  expect(
    contactsContract.parse(
      reordered.map((c) => ({ ...c, email: "same@example.com" })),
    ),
  ).toHaveLength(2);
  expect(() =>
    contactsContract.parse(
      reordered.map((c) => ({ ...c, purpose: "concert" })),
    ),
  ).toThrow();
  expect(() =>
    contactsContract.parse(
      reordered.map((c) => ({ ...c, purpose: "booking" })),
    ),
  ).toThrow();
  expect(() =>
    contactsContract.parse([
      { ...reordered[0], email: "x@example.com?subject=bad" },
      reordered[1],
    ]),
  ).toThrow();
});

test("contacts accept an optional phone", () => {
  expect(
    contactsContract.parse(
      originalContacts.map((c) => ({ ...c, phone: "" })),
    )[0].phone,
  ).toBe("");
});
