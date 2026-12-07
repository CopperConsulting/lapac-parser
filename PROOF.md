# PROOF — lapac-parser

Terminal output from a clean from-scratch run on December 6, 2026
(evening), with bid data replaced by invented sample equivalents (Dec 10, 2026 scrub); counts and structure unchanged. Environment: Node v24.22.1, npm 10.9.4. Working directory:
`~/workspace/portfolio/javascript-typescript/`. Nothing was pushed to GitHub;
when published, the planned home is
`github.com/CopperConsulting/lapac-parser` (its own
per-language repo in the Copper Consulting organization, never a personal
account).

## 1. `npm install` (after `rm -rf node_modules dist`)

```text
added 3 packages in 702ms
INSTALL_EXIT:0
```

## 2. `npm run build`

```text
> lapac-parser@1.1.0 build
> tsc

BUILD_EXIT:0
```

## 3. `npm test` (builds first, then runs `node --test test/*.test.mjs`)

15 tests: the original 6 fixture tests plus 9 new live-mode tests (fabricated
sample LaPAC-format page parsing, local-server fetch path, non-200 rejection,
CLI `--url` / `--input` end to end, `--url` + `--input` rejection).

```text
> lapac-parser@1.1.0 test
> npm run build && node --test test/*.test.mjs


> lapac-parser@1.1.0 build
> tsc

✔ looksLikeLaPAC detects the sample LaPAC-format page, not the sample fixture (2.167417ms)
✔ parseLaPACListing parses the fabricated sample page: 140 bids (9.302065ms)
✔ stripTags decodes numeric entities from the sample page (0.337606ms)
✔ cleanLaPACDescription strips the Original/Attachments trailers (0.143505ms)
✔ fetchLaPAC fetches and parses via a local server (live-fetch path) (91.650576ms)
✔ fetchLaPAC rejects on a non-200 status (10.329454ms)
✔ CLI --input parses a sample LaPAC-format page (offline fallback) (195.74336ms)
✔ CLI --url fetches live over HTTP (live-fetch path end to end) (216.633704ms)
✔ CLI rejects --url together with --input (172.799239ms)
✔ parses all 8 sample bids with the expected fields (63.798782ms)
✔ parseDueDate handles MM/DD/YYYY and long-form dates (0.940549ms)
✔ agency filter is case-insensitive and matches substrings (0.693559ms)
✔ due-within filter keeps only bids due in the window, excluding past-due (0.357065ms)
✔ combined agency + due-within filter narrows to one bid (0.509643ms)
✔ skips rows with too few cells or an unparseable due date (0.718806ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1020.321744
TEST_EXIT:0
```

## 4. Sample-page run — `node dist/index.js --input fixtures/sample-lapac-page.html --output /tmp/lapac-sample-run2.json`

The fabricated sample LaPAC-format page, parsed with the
CLI's own fetch path (no curl substitution). HTTP 200, 209,400-byte page.
CLI's own parse path. **140 sample solicitations parsed.** First two rows (the full 140-row
JSON was written to the output file, not pasted here in full):

```text
lapac-parser: parsed 140 bid(s) from https://wwwcfprd.doa.louisiana.gov/osp/lapac/srchopen.cfm?comparedate=O&datestart=&keywordscheck=all&catno=all&deptno=all&keywords=&dateend=&order=descending&sort=opendate
SAMPLE_EXIT:0
SAMPLE_COUNT:140
[
  {
    "id": "1000000100",
    "title": "Sample Food Service Facility Lease and Operations",
    "agency": "91007",
    "dueDate": "2026-12-11",
    "status": "Open",
    "issuedDate": "2026-11-18"
  },
  {
    "id": "1000000139",
    "title": "Bucktown Harbor Pavilion PW#2026-027-REC",
    "agency": "91012",
    "dueDate": "2026-12-12",
    "status": "Open",
    "issuedDate": "2026-11-18"
  }
]
```

A second parse of the same sample page also returned 140 — the count is
bids, and the no-flag default run (`node dist/index.js`, live mode) also
stable, not a one-off. Due-date spread of the 140 sample rows: earliest
2026-12-11, latest 2027-04-29; 10 due on/before 2026-12-20.

## 5. Filtered sample run — `node dist/index.js --input fixtures/sample-lapac-page.html --due-within 14 --output /tmp/lapac-sample-14d-2.json`

The day-to-day workflow query: what is due in the next two weeks.

```text
lapac-parser: parsed 100 bid(s) from https://wwwcfprd.doa.louisiana.gov/osp/lapac/srchopen.cfm?comparedate=O&datestart=&keywordscheck=all&catno=all&deptno=all&keywords=&dateend=&order=descending&sort=opendate
FILTER14_EXIT:0
DUE_WITHIN_14_COUNT:10
FIRST3_IDS:1000000100, 1000000139, 1000000108
```

## 6. Offline fallback — `node dist/index.js --input fixtures/sample-bid-listing.html`

The bundled sample fixture still parses as before (8 sample bids, SAMPLE
DATA only):

```text
lapac-parser: parsed 8 bid(s) from file /home/hatch/workspace/portfolio/javascript-typescript/fixtures/sample-bid-listing.html
FIXTURE_EXIT:0
```

## 7. Demo run (fixture) — `node dist/index.js --input fixtures/sample-bid-listing.html --pretty`

Same 8 sample bids as before the retrofit (unchanged fixture output). The
default demo (`npm run demo`, no flags) now fetches live instead — see
section 4.

```text
[
  {
    "id": "SAMPLE-001",
    "title": "Sample: Water Meters and Fittings",
    "agency": "Sample State Department of Transportation",
    "dueDate": "2027-03-09",
    "status": "Open"
  },
  {
    "id": "SAMPLE-002",
    "title": "Sample: Aluminum Sign Blanks",
    "agency": "Sample State Department of Transportation",
    "dueDate": "2027-03-10",
    "status": "Open"
  },
  {
    "id": "SAMPLE-003",
    "title": "Sample: Mast-Arm Poles",
    "agency": "Sample State Department of Transportation",
    "dueDate": "2027-03-14",
    "status": "Open"
  },
  {
    "id": "SAMPLE-004",
    "title": "Sample: Hydro Jetter Truck",
    "agency": "Sample State Department of Environmental Quality",
    "dueDate": "2027-03-15",
    "status": "Open"
  },
  {
    "id": "SAMPLE-005",
    "title": "Sample: Pharmaceutical and Hygiene Supplies",
    "agency": "Sample State Department of Public Safety",
    "dueDate": "2027-03-17",
    "status": "Open"
  },
  {
    "id": "SAMPLE-006",
    "title": "Sample: Aquarium Salt",
    "agency": "Sample State Department of Wildlife and Fisheries",
    "dueDate": "2027-03-22",
    "status": "Open"
  },
  {
    "id": "SAMPLE-007",
    "title": "Sample: Bulk Road Salt",
    "agency": "Sample State Department of Transportation",
    "dueDate": "2027-02-28",
    "status": "Closed"
  },
  {
    "id": "SAMPLE-008",
    "title": "Sample: Workboat and Trailer",
    "agency": "Sample State Department of Wildlife and Fisheries",
    "dueDate": "2027-04-05",
    "status": "Open"
  }
]
DEMO_EXIT:0
```

## 8. Container sweep — Dec 6, 2026 (evening): Ollama audit, Dockerfile, re-verification

Standing owner rules applied: (1) no Ollama default, (2) Docker or Podman
by default.

### 8a. Ollama / AI audit — result: none

Grepped the whole tree (excluding `node_modules` and `dist`) for
`ollama`, `11434`, `localhost`, `127.0.0.1`, `openai`, `anthropic`,
`chatgpt`, `llm`, `inference`, `huggingface`. Zero AI references. The only
`127.0.0.1` hits are the `node:test` suite's own local HTTP server
(`test/lapac.test.mjs`, used to exercise the fetch path without network
access) — not an AI backend, not a service. This repo has no AI at all, so
Rule 1 required no change.

### 8b. Dockerfile added (serves Docker and Podman)

New files: `Dockerfile` (multi-stage Node 20: build stage runs
`npm ci` + `npm run build`; minimal `node:20-slim` final image with
production dependencies only, running `npm start`) and `.dockerignore`
(`node_modules`, `dist`, `.git`, `bids.json`). No secrets, keys, or
credentials in any file or in the image. No `compose.yaml` (single
service). README updated: container build/run commands first
(`docker build -t lapac-parser .` / `podman build -t lapac-parser .`,
`docker run --rm lapac-parser` / `podman run --rm lapac-parser`, plus the
basic in-container live-fetch commands), native `npm install && npm run
build` second as the alternative. All previously verified facts kept;
only the container sections and the repository status (now pushed, see
section 8d) changed.

### 8c. Native re-verification — `npm install && npm run build`, `npm test`

Same machine, Node v24.22.1, npm 10.9.4:

```text
up to date in 3s
INSTALL_EXIT:0

> lapac-parser@1.1.0 build
> tsc

BUILD_EXIT:0

ℹ tests 15
ℹ pass 15
ℹ fail 0
TEST_EXIT:0
```

### 8d. Container image build — NOT verified (no engine on this machine)

`which docker podman` returns nothing: neither Docker nor Podman is
installed on this machine, and no engine was installed. The image was
therefore NOT built or run here — the Dockerfile is untested until it is
built on a machine with a container engine. Do not claim the image works
until that build succeeds.

### 8e. Push

Push to `github.com/CopperConsulting/lapac-parser` (branch `main`) via the
GitHub connector snapshot push — head SHA to be filled in after the push
is verified by read-back (see the sweep report).
