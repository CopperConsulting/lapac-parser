/**
 * lapac-parser — parse a LaPAC-style bid-listing HTML table into structured rows.
 *
 * Zero runtime dependencies. The parser works on the table markup itself
 * (rows and cells), so it runs fully offline against a local HTML file.
 */

export interface Bid {
  /** Bid number as shown in the listing, e.g. "SAMPLE-001". */
  id: string;
  /** Bid title as shown in the listing. */
  title: string;
  /**
   * Issuing agency as shown in the listing. For live LaPAC rows this is
   * the department/help code from the listing's Help column (e.g.
   * "91007") — the open-solicitations table lists no agency name.
   */
  agency: string;
  /** Due date, normalised to ISO YYYY-MM-DD. */
  dueDate: string;
  /**
   * Date issued, normalised to ISO YYYY-MM-DD. Only present for live
   * LaPAC rows (the listing's "Date Issued" column).
   */
  issuedDate?: string;
  /** Status as shown in the listing, e.g. "Open" or "Closed". */
  status: string;
}

export interface FilterOptions {
  /** Case-insensitive substring match on agency. Omit for no agency filter. */
  agency?: string;
  /**
   * Keep only bids due within this many days of `referenceDate`
   * (inclusive, and not already past due). Omit for no date filter.
   */
  dueWithinDays?: number;
  /** Date "today" is measured from. Defaults to the current date. */
  referenceDate?: Date;
}

/** Decode one numeric character reference (&#35; or &#x23;), or null. */
function decodeNumericEntity(codePoint: number): string | null {
  try {
    return String.fromCodePoint(codePoint);
  } catch {
    return null;
  }
}

/** Strip HTML tags and decode the entities a listing page uses. */
export function stripTags(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex: string) => {
      return decodeNumericEntity(parseInt(hex, 16)) ?? match;
    })
    .replace(/&#(\d+);/g, (match, dec: string) => {
      return decodeNumericEntity(parseInt(dec, 10)) ?? match;
    })
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse a due date from the formats a listing page uses:
 * "03/09/2027", "03/09/2027 02:00 PM", or "March 9, 2027".
 * Returns an ISO YYYY-MM-DD string, or null if it cannot be parsed.
 */
export function parseDueDate(raw: string): string | null {
  const text = stripTags(raw);
  const mdy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mdy) {
    const [, month, day, year] = mdy;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  const longForm = Date.parse(text);
  if (!Number.isNaN(longForm)) {
    return new Date(longForm).toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Parse every data row of the first bid-listing table in `html`.
 * The header row is skipped. Rows with fewer than 5 cells, or with an
 * unparseable due date, are skipped rather than emitted half-filled.
 */
export function parseBidListing(html: string): Bid[] {
  const bids: Bid[] = [];
  const rowPattern = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowPattern.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    // Skip the header row (it uses <th>, not <td>).
    if (!/<td/i.test(rowHtml)) continue;
    const cells: string[] = [];
    const cellPattern = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellPattern.exec(rowHtml)) !== null) {
      cells.push(stripTags(cellMatch[1]));
    }
    if (cells.length < 5) continue;
    const [id, title, agency, dueDateRaw, status] = cells;
    const dueDate = parseDueDate(dueDateRaw);
    if (!id || !title || !agency || !dueDate || !status) continue;
    bids.push({ id, title, agency, dueDate, status });
  }
  return bids;
}

/** Apply the agency and due-within-N-days filters to parsed bids. */
export function filterBids(bids: Bid[], options: FilterOptions = {}): Bid[] {
  const reference = options.referenceDate ?? new Date();
  const referenceDay = Date.UTC(
    reference.getUTCFullYear(),
    reference.getUTCMonth(),
    reference.getUTCDate(),
  );
  return bids.filter((bid) => {
    if (options.agency) {
      if (!bid.agency.toLowerCase().includes(options.agency.toLowerCase())) {
        return false;
      }
    }
    if (options.dueWithinDays !== undefined) {
      const due = new Date(`${bid.dueDate}T00:00:00Z`);
      const diffDays = Math.round(
        (due.getTime() - referenceDay) / (1000 * 60 * 60 * 24),
      );
      if (diffDays < 0 || diffDays > options.dueWithinDays) return false;
    }
    return true;
  });
}

/**
 * Strip the trailers LaPAC appends to every description (" Original:
 * <bid id>" and any " Attachments: ..." trailer), mirroring the
 * production sync tooling's cleanDescription.
 */
export function cleanLaPACDescription(value: string): string {
  let text = value;
  const original = text.indexOf(" Original:");
  if (original >= 0) text = text.slice(0, original);
  const attachments = text.indexOf(" Attachments:");
  if (attachments >= 0) text = text.slice(0, attachments);
  return text.trim();
}

/**
 * Does `html` look like a live LaPAC open-solicitations page? The real
 * table's header reads "Bid Number | Description | Date Issued |
 * Bid Open Date/Time | Help" — the "Bid Open Date/Time" column is the
 * discriminator (the bundled sample fixture uses "Due Date" instead).
 */
export function looksLikeLaPAC(html: string): boolean {
  return /Bid Number/i.test(html) && /Bid Open Date\/Time/i.test(html);
}

/**
 * Parse the live LaPAC open-solicitations table from `html`.
 *
 * The real table's columns are: Bid Number, Description, Date Issued,
 * Bid Open Date/Time, Help. Mapping to Bid: id = bid number, title =
 * description (trailer stripped), issuedDate = date issued, dueDate =
 * bid open date/time (time of day dropped, date kept), agency = the
 * Help column's department code (the listing shows no agency name),
 * status = "Open" (the page lists open solicitations only).
 *
 * Addendum rows nested under a bid have only 2 cells and are skipped,
 * as are rows with an empty id or an unparseable open date. Returns []
 * when no LaPAC results table is found.
 */
export function parseLaPACListing(html: string): Bid[] {
  const tablePattern = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;
  let tableHtml: string | null = null;
  while ((tableMatch = tablePattern.exec(html)) !== null) {
    const inner = tableMatch[1];
    if (/Bid Number/i.test(inner) && /Bid Open Date\/Time/i.test(inner)) {
      tableHtml = inner;
      break;
    }
  }
  if (tableHtml === null) return [];

  const bids: Bid[] = [];
  const rowPattern = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowPattern.exec(tableHtml)) !== null) {
    const rowHtml = rowMatch[1];
    // Skip the header row (it uses <th>, not <td>).
    if (!/<td/i.test(rowHtml)) continue;
    const cells: string[] = [];
    const cellPattern = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellPattern.exec(rowHtml)) !== null) {
      cells.push(stripTags(cellMatch[1]));
    }
    if (cells.length < 5) continue; // addendum row — belongs to the bid above
    const [id, description, issuedRaw, openRaw, helpCode] = cells;
    const dueDate = parseDueDate(openRaw);
    const issuedDate = parseDueDate(issuedRaw);
    const title = cleanLaPACDescription(description);
    if (!id || !title || !dueDate || !helpCode) continue;
    const bid: Bid = { id, title, agency: helpCode, dueDate, status: "Open" };
    if (issuedDate) bid.issuedDate = issuedDate;
    bids.push(bid);
  }
  return bids;
}
