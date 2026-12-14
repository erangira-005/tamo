/**
 * Build a CSV file safely.
 * - Quotes every value and doubles inner quotes.
 * - Prefixes values starting with = + - @ so spreadsheet apps don't run
 *   them as formulas ("CSV injection").
 */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const escape = (value: string | number | null | undefined) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [headers, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
}
