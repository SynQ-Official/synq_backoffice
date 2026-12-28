// Run with: node --test src/lib/field-errors.test.mjs src/lib/phone.test.mjs
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { errorFor, fieldErrorsOf, fieldMessage as fieldMessageIn, GENERIC, outcomeUnknown } from "./field-errors.ts";
import { makeT } from "../i18n/translate.ts";

const en = makeT("en");
const fr = makeT("fr");
const fieldMessage = (code) => fieldMessageIn(code, en);

describe("fieldErrorsOf", () => {
  it("keeps only well-formed entries, in the API's order", () => {
    const body = { errors: [{ field: "emergencyNumber", code: "phoneNotValid" }, { field: 3 }, null, { field: "name", code: "isNotEmpty" }] };
    assert.deepEqual(fieldErrorsOf(body), [{ field: "emergencyNumber", code: "phoneNotValid" }, { field: "name", code: "isNotEmpty" }]);
  });
  for (const body of [undefined, null, "x", {}, { errors: "no" }]) {
    it(`is empty for ${JSON.stringify(body)}`, () => assert.deepEqual(fieldErrorsOf(body), []));
  }
});

describe("messages", () => {
  it("say what is wrong for the phone codes", () => {
    for (const code of ["isPhone", "phoneCountryRequired", "phoneNotPossible", "phoneNotValid"]) assert.notEqual(fieldMessage(code), GENERIC);
  });
  it("explains a person who cannot take the work", () => {
    assert.equal(fieldMessage("notEligible"), "This person cannot take this on. Choose another clinician.");
  });
  it("never show an unknown code", () => {
    assert.equal(fieldMessage("brandNewCode"), GENERIC);
    assert.equal(fieldMessage(undefined), GENERIC);
  });
  it("find a field or a path below it", () => {
    const errors = [{ field: "contacts.1.phone", code: "isPhone" }];
    assert.equal(errorFor(errors, "contacts")?.code, "isPhone");
    assert.equal(errorFor(errors, "email"), undefined);
  });
});

describe("outcomeUnknown", () => {
  it("is true when no answer came, false for a refusal", () => {
    for (const status of [0, 502, 503, 504]) assert.equal(outcomeUnknown(status), true);
    for (const status of [400, 401, 403, 409, 429, 500]) assert.equal(outcomeUnknown(status), false);
  });
  it("is false when the back office answers SESSION_UNAVAILABLE: the request was never sent", () => {
    assert.equal(outcomeUnknown(503, "SESSION_UNAVAILABLE"), false);
    assert.equal(outcomeUnknown(503), true);
  });
});

describe("coverage and licence refusals", () => {
  it("say why the date or the clinician is refused", () => {
    assert.equal(fieldMessage("inPast"), "This date is in the past.");
    assert.equal(fieldMessage("licenceExpired"), "This clinician's licence is expired or ends before the shift does.");
    assert.equal(fieldMessage("away"), "This clinician is away during this period.");
  });
});

describe("in French", () => {
  it("builds the sentence in French", () => {
    assert.equal(fieldMessageIn("inPast", fr), "Cette date est passée.");
  });
});
