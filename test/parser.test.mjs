import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { filterBids, parseBidListing, parseDueDate } from "../dist/parser.js";

const fixturePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "fixtures",
  "sample-bid-listing.html",
);
const fixtureHtml = readFileSync(fixturePath, "utf8");
// Fixed reference date so the due-within tests are deterministic.
const referenceDate = new Date("2027-03-06T00:00:00Z");

test("parses all 8 sample bids with the expected fields", () => {
  const bids = parseBidListing(fixtureHtml);
  assert.equal(bids.length, 8);
  assert.deepEqual(bids[0], {
    id: "SAMPLE-001",
    title: "Sample: Water Meters and Fittings",
    agency: "Sample State Department of Transportation",
    dueDate: "2027-03-09",
    status: "Open",
  });
  assert.equal(bids[6].status, "Closed");
  assert.equal(bids[7].dueDate, "2027-04-05");
});

test("parseDueDate handles MM/DD/YYYY and long-form dates", () => {
  assert.equal(parseDueDate("03/09/2027"), "2027-03-09");
  assert.equal(parseDueDate("03/09/2027 02:00 PM"), "2027-03-09");
  assert.equal(parseDueDate("March 9, 2027"), "2027-03-09");
  assert.equal(parseDueDate("not a date"), null);
});

test("agency filter is case-insensitive and matches substrings", () => {
  const bids = parseBidListing(fixtureHtml);
  const filtered = filterBids(bids, {
    agency: "wildlife",
    referenceDate,
  });
  assert.deepEqual(
    filtered.map((b) => b.id),
    ["SAMPLE-006", "SAMPLE-008"],
  );
});

test("due-within filter keeps only bids due in the window, excluding past-due", () => {
  const bids = parseBidListing(fixtureHtml);
  const filtered = filterBids(bids, { dueWithinDays: 14, referenceDate });
  assert.deepEqual(
    filtered.map((b) => b.id),
    ["SAMPLE-001", "SAMPLE-002", "SAMPLE-003", "SAMPLE-004", "SAMPLE-005"],
  );
});

test("combined agency + due-within filter narrows to one bid", () => {
  const bids = parseBidListing(fixtureHtml);
  const filtered = filterBids(bids, {
    agency: "Transportation",
    dueWithinDays: 7,
    referenceDate,
  });
  assert.deepEqual(
    filtered.map((b) => b.id),
    ["SAMPLE-001", "SAMPLE-002"],
  );
});

test("skips rows with too few cells or an unparseable due date", () => {
  const html = `<table><tr><th>Bid</th><th>Title</th><th>Agency</th><th>Due</th><th>Status</th></tr>
    <tr><td>BAD-1</td><td>Only two cells</td></tr>
    <tr><td>BAD-2</td><td>Bad date</td><td>Some Agency</td><td>soon</td><td>Open</td></tr>
    <tr><td>GOOD-1</td><td>Good row</td><td>Some Agency</td><td>03/20/2027</td><td>Open</td></tr></table>`;
  assert.deepEqual(parseBidListing(html).map((b) => b.id), ["GOOD-1"]);
});
