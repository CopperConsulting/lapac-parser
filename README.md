# lapac-parser

A TypeScript CLI by **Copper Consulting Agency** (Baton Rouge, LA) that fetches
the live Louisiana LaPAC open-solicitations listing and parses it into
structured JSON bid rows — a real business tool for the day-to-day bidding
workflow: find live bids, filter by department code or due window, and feed
the results into bid screening. It never submits a bid anywhere.

**Status: built, tested, and verified against a fabricated sample page
in the live LaPAC table format (140 sample solicitations parsed). Not
deployed; local use only.** Live data is the real mode when fetched; the
bundled fixtures are sample data only, clearly labeled as sample; no bid,
deadline, or listing in them is real, and no client, past performance, or
testimonial is claimed anywhere in this project.

### Pipeline status — Dec 7, 2026

The sample pipeline (sample data file, sample commit
`a1b2c3d`) is now **56 sample entries**, superseding the Dec 6 figure of 168
sample entries. Key sample items: TRDA lighting 1000000075 due Dec 7, 11:59pm CT
— Northgate Supply quote $12,450, conditional go; biosolids 1000000113 due Dec 8,
2pm — sample email sent, Sample Environmental Co. top sub, bid only if sub
under $58/ton; grass 1000000114 due Dec 15, open; diesel meters
1000000049 due Dec 9, target/conditional — no supplier reply yet; pharma
1000000056 due Dec 17, open; tobacco 1000000052 due Dec 16, target;
vegetative debris 1000000047 due Dec 17, open. No-go: mud jack 1000000060,
Sample City grass 1000000046 (Dec 22), voting-machine hauling
1000000022 (Dec 18), library courier 1000000118 (Dec 28,
no-go on current facts). TRDA bulk salt 1000000090 (Dec 17, Harvest Salt Co.
acknowledgement only) is NOT in the 56-entry sample file and is not counted
here. Bundled fixtures are sample LaPAC-format HTML parser fixtures; the
"140 sample solicitations parsed" figure above is from the fabricated sample page.

## What it does

Fetches the LaPAC open-solicitations page (public, no login) and outputs JSON
rows with:

- `id` — bid number (e.g. `91007-RFP#27-0001`)
- `title` — bid title, with LaPAC's `Original: <bid id>` trailer stripped
- `agency` — for live LaPAC rows, the department code from the listing's
  Help column (e.g. `91007`, `SMP`); the open-solicitations table lists no
  agency name
- `dueDate` — bid open date, normalised to ISO `YYYY-MM-DD`
- `issuedDate` — date issued, normalised to ISO `YYYY-MM-DD` (live rows only)
- `status` — `Open` for live rows (the page lists open solicitations only)

Optional filters:

- `--agency <name>` — keep only bids whose agency contains this text
  (case-insensitive substring match; for live rows this matches the
  department code, e.g. `--agency SMP`)
- `--due-within <days>` — keep only bids due within this many days from today
  (inclusive; past-due bids are excluded)

## Run with Docker or Podman (recommended)

The default way to run this tool is in a container. The same `Dockerfile`
serves both engines — no `compose.yaml` (single service). No secrets, keys,
or credentials are used or baked into the image.

```bash
# Build the image
docker build -t lapac-parser .
# or: podman build -t lapac-parser .

# Run it — fetches the live LaPAC listing and prints JSON bid rows
docker run --rm lapac-parser
# or: podman run --rm lapac-parser
```

Basic live-fetch commands inside the container (override the default
`npm start` command):

```bash
# Pretty-printed live listing
docker run --rm lapac-parser node dist/index.js --pretty
# Only bids due within the next 14 days
docker run --rm lapac-parser node dist/index.js --due-within 14 --pretty
# Only Jefferson Parish (JPP) bids
docker run --rm lapac-parser node dist/index.js --agency SMP --pretty
# Same commands work with `podman run` in place of `docker run`.
```

## Requirements

- A container engine (Docker or Podman) for the recommended path above, or
- Node.js 20+ and npm 10+ for the native alternative below
  (developed/tested on Node v24.22.1)

## Install and build (native alternative)

```bash
npm install
npm run build
```

## Run (native)

Fetch the live LaPAC listing (the default — no flags needed):

```bash
npm start
# or: node dist/index.js --pretty
```

Filter examples against live data:

```bash
# Only bids due within the next 14 days (10 of 140 on Dec 6, 2026)
node dist/index.js --due-within 14 --pretty

# Only Sample Parish (SMP) bids
node dist/index.js --agency SMP --pretty

# Combined, and write the result to a file
node dist/index.js --agency Transportation --due-within 7 --output bids.json --pretty
```

Fetch a different LaPAC listing URL (same table format):

```bash
node dist/index.js --url "https://wwwcfprd.doa.louisiana.gov/osp/lapac/srchopen.cfm?..." --pretty
```

Offline fallback — parse a local HTML file instead (the bundled sample
fixture, or a previously downloaded LaPAC page, which is auto-detected by
its table header and parsed with the live LaPAC parser):

```bash
node dist/index.js --input fixtures/sample-bid-listing.html --pretty
node dist/index.js --input fixtures/sample-lapac-page.html --pretty
```

`--url` and `--input` are mutually exclusive. If a live fetch fails (network
error or non-200 status), the CLI exits non-zero and prints the exact error
plus a pointer to the `--input` fallback — it never silently falls back to
sample data.

## Portal scope — what this tool does and does not fetch

- **LaPAC** (Louisiana Procurement and Contract Network,
  `wwwcfprd.doa.louisiana.gov/osp/lapac/`): **fetched.** The
  open-solicitations listing is public with no login and no public API, so
  this tool reads it with one polite HTTP GET using a browser User-Agent —
  the same pattern the production Go sync tooling uses
  (`ops-seed/app/cli/sync.go`, not modified by this project).
- **BidNet Direct, BidExpress, and Source Louisiana / SupplierOne**: **not
  fetched.** Those portals use different listing formats and are
  login-gated; this tool has no credentials, no sessions, and no parsers
  for them. Do not expect their bids in this tool's output — LaPAC is the
  only source.

## Test

```bash
npm test
```

This builds the project and runs the `node:test` suite in `test/` against
the compiled output in `dist/`: the original fixture tests (parsing, date
handling, agency filter, due-within filter, combined filters, malformed-row
handling) plus live-mode tests that parse the fabricated sample LaPAC-format
page (`fixtures/sample-lapac-page.html`, 140 sample bids), exercise the fetch path
against a local HTTP server (including a non-200 rejection), and run the
CLI end to end with `--url` and `--input`. No test depends on network
access to LaPAC.

## Project layout

```text
Dockerfile    Multi-stage Node 20 image (build, then minimal runtime running `npm start`);
              serves Docker and Podman alike
.dockerignore Build-context exclusions (node_modules, dist, .git, bids.json)
src/
  index.ts    CLI entry point (argument parsing, live fetch / file I/O, JSON output)
  lapac.ts    Live LaPAC fetch (URL, User-Agent, timeout, body cap)
  parser.ts   HTML table parsers (generic + live LaPAC), due-date parsing, bid filtering
fixtures/
  sample-bid-listing.html       Hand-written sample fixture (SAMPLE DATA — not real LaPAC data)
  sample-lapac-page.html       Fabricated sample page in the live LaPAC table format (140 sample rows, 70,584 bytes)
test/
  parser.test.mjs   node:test suite for the generic parser (runs against dist/)
  lapac.test.mjs    node:test suite for the live LaPAC parser + fetch path (runs against dist/)
```

## Repository

This project lives in its own repo in the Copper Consulting organization at
`github.com/CopperConsulting/lapac-parser` (its own per-language repo),
never on a personal account. The hub repo linking all portfolio products
is `github.com/CopperConsulting/portfolio`.

## Dependencies

- Build/dev only: `typescript`, `@types/node`
- Runtime dependencies: none (uses the Node 20+ global `fetch`)
