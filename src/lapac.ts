/**
 * lapac.ts — fetching the live LaPAC open-solicitations page.
 *
 * LaPAC has no login and no public API, so the live mode is one polite
 * HTTP GET of the public listing page with a normal browser User-Agent,
 * the same pattern the production Go sync tooling uses (see
 * ops-seed/app/cli/sync.go — not modified by this project). One request
 * per run, 30-second timeout, 10 MB body cap. Nothing is submitted
 * anywhere; this only reads the public listing.
 */

/** Live LaPAC open-solicitations listing (public, no login). */
export const LAPAC_URL =
  "https://wwwcfprd.doa.louisiana.gov/osp/lapac/srchopen.cfm?comparedate=O&datestart=&keywordscheck=all&catno=all&deptno=all&keywords=&dateend=&order=descending&sort=opendate";

/** Browser User-Agent, matching the production sync tooling. */
export const LAPAC_USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/** Maximum listing-page body we will read (10 MB; the live page is ~200 KB). */
export const MAX_LAPAC_BODY_BYTES = 10 << 20;

/**
 * Fetch the LaPAC listing page at `url` (defaults to LAPAC_URL) and
 * return its HTML. Rejects on a network error, a non-200 status, or an
 * over-cap body. Uses the global fetch (Node 20+).
 */
export async function fetchLaPAC(url: string = LAPAC_URL): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": LAPAC_USER_AGENT },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new Error(
      `fetch ${url}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (!response.ok) {
    throw new Error(
      `fetch ${url}: unexpected status ${response.status} ${response.statusText}`,
    );
  }
  const html = await response.text();
  if (html.length > MAX_LAPAC_BODY_BYTES) {
    throw new Error(
      `fetch ${url}: response body ${html.length} bytes exceeds ${MAX_LAPAC_BODY_BYTES}-byte cap`,
    );
  }
  return html;
}
