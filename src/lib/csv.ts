import { normalizePhone } from "./phone";

export type CsvRow = Record<string, string>;

export type ParsedCsv = {
  headers: string[];
  rows: CsvRow[];
  phoneColumn: string;
};

/** Minimal CSV parser that handles quotes and commas inside quoted fields. */
export function parseCsv(text: string): { headers: string[]; rows: CsvRow[] } {
  const rows = parseCsvRows(text);
  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = rows[0].map((h) => h.trim());
  const dataRows: CsvRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i];
    if (cells.every((c) => c.trim() === "")) continue;

    const row: CsvRow = {};
    headers.forEach((header, index) => {
      row[header] = (cells[index] ?? "").trim();
    });
    dataRows.push(row);
  }

  return { headers, rows: dataRows };
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char === "\r") {
      // ignore; handle \r\n via \n
    } else {
      cell += char;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

export function detectPhoneColumn(headers: string[], rows: CsvRow[]): string {
  const phoneLike = headers.find((h) =>
    /phone|mobile|cell|tel|msisdn/i.test(h),
  );
  if (phoneLike) return phoneLike;

  // Fall back: column whose values look most like phone numbers
  let bestHeader = headers[0] ?? "phone";
  let bestScore = -1;

  for (const header of headers) {
    let score = 0;
    for (const row of rows.slice(0, 50)) {
      const digits = normalizePhone(row[header] ?? "");
      if (digits.length >= 7 && digits.length <= 15) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestHeader = header;
    }
  }

  return bestHeader;
}

export function parseCsvWithPhone(text: string): ParsedCsv {
  const { headers, rows } = parseCsv(text);
  if (headers.length === 0) {
    throw new Error("CSV appears empty.");
  }
  const phoneColumn = detectPhoneColumn(headers, rows);
  return { headers, rows, phoneColumn };
}

/**
 * Keep rows from listCsv whose phone is NOT present in scrubCsv.
 * (Numbers appearing in both are "scrubbed" out of the result.)
 */
export function scrubPhones(listCsv: ParsedCsv, scrubCsv: ParsedCsv): CsvRow[] {
  const scrubbed = new Set(
    scrubCsv.rows
      .map((row) => normalizePhone(row[scrubCsv.phoneColumn] ?? ""))
      .filter((n) => n.length > 0),
  );

  return listCsv.rows.filter((row) => {
    const phone = normalizePhone(row[listCsv.phoneColumn] ?? "");
    if (!phone) return true;
    return !scrubbed.has(phone);
  });
}

export function rowsToCsv(headers: string[], rows: CsvRow[]): string {
  const escape = (value: string) => {
    if (/[",\n\r]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const lines = [
    headers.map(escape).join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h] ?? "")).join(",")),
  ];

  return lines.join("\n") + "\n";
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
