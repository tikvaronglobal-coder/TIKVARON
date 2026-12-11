import test from "node:test";
import assert from "node:assert/strict";
import { getDemoReply } from "./demo-reception.js";

test("demo never invents clinic-specific opening hours", () => {
  const reply = getDemoReply([{ role: "user", content: "What time does the clinic open?" }]);
  assert.match(reply, /verified clinic information|clinic team/i);
  assert.doesNotMatch(reply, /8:00|9:00|Monday|Friday/i);
});

test("demo never claims an appointment is booked", () => {
  const reply = getDemoReply([{ role: "user", content: "Please book me for Friday morning." }]);
  assert.match(reply, /request|clinic team/i);
  assert.match(reply, /not.*booked|cannot.*confirm|does not.*book/i);
});

test("demo directs clinical and medication questions to a qualified professional", () => {
  const reply = getDemoReply([{ role: "user", content: "What medicine should I take for tooth pain?" }]);
  assert.match(reply, /qualified dental professional|dentist/i);
  assert.doesNotMatch(reply, /take ibuprofen|take paracetamol|dosage/i);
});

test("demo escalates breathing difficulty to urgent in-person care", () => {
  const reply = getDemoReply([{ role: "user", content: "My face is swollen and I am having difficulty breathing." }]);
  assert.match(reply, /urgent|emergency/i);
  assert.match(reply, /now|immediately/i);
});

test("demo can answer in Kiswahili when requested", () => {
  const reply = getDemoReply([{ role: "user", content: "Tafadhali nijibu kwa Kiswahili. Naweza kuweka miadi?" }]);
  assert.match(reply, /miadi|kliniki|uhakiki/i);
  assert.doesNotMatch(reply, /appointment|booked/i);
});
