#!/usr/bin/env node
/**
 * lapac-parser CLI.
 *
 * Business tool for Copper Consulting Agency (Baton Rouge, LA): fetches
 * the live Louisiana LaPAC open-solicitations listing and parses it into
 * JSON bid rows for the real day-to-day bidding workflow — find live
 * bids, filter by agency/department code or due window, and feed the
 * results into bid screening. It never submits a bid anywhere.
 *
 * Live mode is the default: one polite GET of the public LaPAC listing
 * (no login, no API) with a browser User-Agent. --input is the offline
 * fallback: parse a local HTML file instead (the bundled sample fixture,
 * or a previously downloaded LaPAC page).
 *
 * Usage:
 *   lapac-parser [--url <LaPAC listing URL>] [--input <file>]
 *                [--agency <name>] [--due-within <days>]
 *                [--output <file>] [--pretty]
 *
 * Defaults: --url is the live LaPAC open-solicitations URL; output is
 * JSON on stdout. --url and --input are mutually exclusive.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchLaPAC, LAPAC_URL } from "./lapac.js";
import {
  filterBids,
  looksLikeLaPAC,
  parseBidListing,
  parseLaPACListing,
  type FilterOptions,
} from "./parser.js";

function printUsage(): void {
  console.error(`Usage: lapac-parser [--url <LaPAC listing URL>] [--input <file>] [--agency <name>] [--due-within <days>] [--output <file>] [--pretty]

Options:
  --url <url>          LaPAC listing URL to fetch live (default: the LaPAC open-solicitations URL)
  --input <file>       HTML file to parse instead (offline fallback)
  --agency <name>      Only include bids whose agency contains this text (case-insensitive).
                       For live LaPAC rows the agency is the department code from the
                       listing's Help column (e.g. --agency 91007).
  --due-within <days>  Only include bids due within this many days from today
  --output <file>      Write JSON to this file instead of stdout
  --pretty             Pretty-print the JSON output
  --help               Show this help

Live mode is the default (no flags fetches the live LaPAC page). To use the
bundled sample fixture offline instead, pass --input explicitly:
  lapac-parser --input fixtures/sample-bid-listing.html --pretty`);
}

function parseArgs(argv: string[]): {
  url?: string;
  input?: string;
  output?: string;
  pretty: boolean;
  filter: FilterOptions;
} {
  const filter: FilterOptions = {};
  let url: string | undefined;
  let input: string | undefined;
  let output: string | undefined;
  let pretty = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    } else if (arg === "--pretty") {
      pretty = true;
    } else if (arg === "--url" && next) {
      url = next;
      i += 1;
    } else if (arg === "--input" && next) {
      input = next;
      i += 1;
    } else if (arg === "--output" && next) {
      output = next;
      i += 1;
    } else if (arg === "--agency" && next) {
      filter.agency = next;
      i += 1;
    } else if (arg === "--due-within" && next) {
      const days = Number(next);
      if (!Number.isInteger(days) || days < 0) {
        console.error(`Error: --due-within expects a non-negative integer, got "${next}".`);
        process.exit(1);
      }
      filter.dueWithinDays = days;
      i += 1;
    } else {
      console.error(`Error: unknown argument "${arg}".`);
      printUsage();
      process.exit(1);
    }
  }
  if (url !== undefined && input !== undefined) {
    console.error("Error: --url and --input are mutually exclusive — use one source.");
    printUsage();
    process.exit(1);
  }
  return { url, input, output, pretty, filter };
}

async function main(): Promise<void> {
  const { url, input, output, pretty, filter } = parseArgs(process.argv.slice(2));

  let html: string;
  let source: string;
  if (input !== undefined) {
    // Offline fallback: parse a local HTML file. A downloaded live LaPAC
    // page is detected by its table header and parsed with the LaPAC
    // parser; anything else uses the generic listing parser.
    const inputPath = resolve(input);
    try {
      html = readFileSync(inputPath, "utf8");
    } catch {
      console.error(`Error: could not read input file "${inputPath}".`);
      process.exit(1);
    }
    source = `file ${inputPath}`;
  } else {
    // Live mode (default): fetch the LaPAC listing over the network.
    const liveUrl = url ?? LAPAC_URL;
    try {
      html = await fetchLaPAC(liveUrl);
    } catch (err) {
      console.error(
        `Error: live fetch failed — ${err instanceof Error ? err.message : String(err)}`,
      );
      console.error(
        "Tip: use --input with a previously downloaded LaPAC page (or the bundled sample fixture) as the offline fallback.",
      );
      process.exit(1);
    }
    source = liveUrl;
  }

  const bids = filterBids(
    looksLikeLaPAC(html) ? parseLaPACListing(html) : parseBidListing(html),
    filter,
  );
  console.error(`lapac-parser: parsed ${bids.length} bid(s) from ${source}`);
  const json = pretty ? JSON.stringify(bids, null, 2) : JSON.stringify(bids);

  if (output) {
    writeFileSync(resolve(output), `${json}\n`, "utf8");
  } else {
    console.log(json);
  }
}

main();
