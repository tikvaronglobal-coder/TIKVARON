import test from "node:test";
import assert from "node:assert/strict";
import { validateAppointmentRequest } from "./appointment-validation.js";

const valid = {
  patientName: "Amina N.",
  phone: "+254712345678",
  service: "Routine check-up",
  preferredDate: "2026-12-10",
  preferredTime: "10:00",
  note: ""
};

test("accepts a complete appointment request with a future date", () => {
  assert.deepEqual(validateAppointmentRequest(valid, "2026-12-09"), []);
});

test("rejects missing name, phone, service, date and time", () => {
  assert.deepEqual(
    validateAppointmentRequest({ ...valid, patientName: " ", phone: "", service: "", preferredDate: "", preferredTime: "" }, "2026-12-09"),
    ["Enter the patient's name.", "Enter a contact phone number.", "Choose a service.", "Choose a preferred date.", "Choose a preferred time."]
  );
});

test("rejects a date earlier than today", () => {
  assert.ok(validateAppointmentRequest({ ...valid, preferredDate: "2026-12-08" }, "2026-12-09").includes("Choose today or a future date."));
});

test("rejects malformed phone numbers and overlong notes", () => {
  assert.ok(validateAppointmentRequest({ ...valid, phone: "call me", note: "x".repeat(501) }, "2026-12-09").includes("Enter a valid phone number."));
  assert.ok(validateAppointmentRequest({ ...valid, note: "x".repeat(501) }, "2026-12-09").includes("Keep the note under 500 characters."));
});
