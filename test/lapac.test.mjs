import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { fetchLaPAC, LAPAC_URL } from "../dist/lapac.js";
import {
  cleanLaPACDescription,
  looksLikeLaPAC,
  parseLaPACListing,
  stripTags,
} from "../dist/parser.js";

const execFileAsync = promisify(execFile);
const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const samplePagePath = resolve(packageDir, "fixtures", "sample-lapac-page.html");
const sampleHtml = readFileSync(samplePagePath, "utf8");
const fixtureHtml = readFileSync(
  resolve(packageDir, "fixtures", "sample-bid-listing.html"),
  "utf8",
);
const cliPath = resolve(packageDir, "dist", "index.js");

// The fabricated sample page mimics the live LaPAC open-solicitations
// page on Dec 6, 2026 (HTTP 200, 209,400 bytes). Its bid table has 210
// solicitation rows + 69 two-cell addendum rows. No bid in it is real.

test("looksLikeLaPAC detects the sample LaPAC-format page, not the sample fixture", () => {
  assert.equal(looksLikeLaPAC(sampleHtml), true);
  assert.equal(looksLikeLaPAC(fixtureHtml), false);
  assert.equal(parseLaPACListing(fixtureHtml).length, 0);
});

test("parseLaPACListing parses the fabricated sample page: 140 bids", () => {
  const bids = parseLaPACListing(sampleHtml);
  assert.equal(bids.length, 140);
  assert.deepEqual(bids[0], {
    id: "1000000100",
    title: "Sample Food Service Facility Lease and Operations",
    agency: "91007",
    issuedDate: "2026-11-18",
    dueDate: "2026-12-11",
    status: "Open",
  });
  // Every row has a real id, title, department code, and ISO dates.
  for (const bid of bids) {
    assert.match(bid.id, /\S/);
    assert.match(bid.title, /\S/);
    assert.match(bid.agency, /\S/);
    assert.match(bid.dueDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(bid.status, "Open");
  }
});

test("stripTags decodes numeric entities from the sample page", () => {
  assert.equal(stripTags("91007-RFP&#x23;27-0001"), "91007-RFP#27-0001");
  assert.equal(stripTags("Facilities &amp; Operation"), "Facilities & Operation");
});

test("cleanLaPACDescription strips the Original/Attachments trailers", () => {
  assert.equal(
    cleanLaPACDescription(
      "Sample Dining Facility Lease Original: 91007-RFP#27-0001",
    ),
    "Sample Dining Facility Lease",
  );
  assert.equal(
    cleanLaPACDescription("Some title Attachments: 2 files"),
    "Some title",
  );
});

test("fetchLaPAC fetches and parses via a local server (live-fetch path)", async () => {
  const server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html" });
    res.end(sampleHtml);
  });
  await new Promise((resolveListen) => server.listen(0, resolveListen));
  try {
    const { port } = server.address();
    const html = await fetchLaPAC(`http://127.0.0.1:${port}/srchopen.cfm`);
    assert.equal(parseLaPACListing(html).length, 140);
  } finally {
    server.close();
  }
});

test("fetchLaPAC rejects on a non-200 status", async () => {
  const server = createServer((_req, res) => {
    res.writeHead(503, { "content-type": "text/plain" });
    res.end("Service Unavailable");
  });
  await new Promise((resolveListen) => server.listen(0, resolveListen));
  try {
    const { port } = server.address();
    await assert.rejects(
      fetchLaPAC(`http://127.0.0.1:${port}/srchopen.cfm`),
      /unexpected status 503/,
    );
  } finally {
    server.close();
  }
});

test("CLI --input parses a sample LaPAC-format page (offline fallback)", async () => {
  const { stdout, stderr } = await execFileAsync("node", [
    cliPath,
    "--input",
    samplePagePath,
  ]);
  const bids = JSON.parse(stdout);
  assert.equal(bids.length, 140);
  assert.equal(bids[0].id, "1000000100");
  assert.match(stderr, /parsed 140 bid\(s\) from file /);
});

test("CLI --url fetches live over HTTP (live-fetch path end to end)", async () => {
  const server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html" });
    res.end(sampleHtml);
  });
  await new Promise((resolveListen) => server.listen(0, resolveListen));
  try {
    const { port } = server.address();
    const { stdout, stderr } = await execFileAsync("node", [
      cliPath,
      "--url",
      `http://127.0.0.1:${port}/srchopen.cfm`,
      "--due-within",
      "30",
    ]);
    const bids = JSON.parse(stdout);
    assert.ok(bids.length > 0 && bids.length <= 140);
    assert.match(stderr, /parsed \d+ bid\(s\) from http:\/\/127\.0\.0\.1/);
  } finally {
    server.close();
  }
});

test("CLI rejects --url together with --input", async () => {
  await assert.rejects(
    execFileAsync("node", [
      cliPath,
      "--url",
      LAPAC_URL,
      "--input",
      samplePagePath,
    ]),
    /mutually exclusive/,
  );
});
