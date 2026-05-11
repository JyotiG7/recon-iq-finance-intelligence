import * as XLSX from "xlsx";
import Papa from "papaparse";

export interface ParsedSheet {
  sheetName?: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

export interface ParsedFile {
  fileName: string;
  sheets: ParsedSheet[];
}

export async function parseFile(file: File): Promise<ParsedFile> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "csv" || ext === "txt") {
    const text = await file.text();
    return { fileName: file.name, sheets: [parseCsvText(text)] };
  }
  const buf = await file.arrayBuffer();
  return parseXlsxBuffer(file.name, buf);
}

export function parseCsvText(text: string, sheetName = "csv"): ParsedSheet {
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
  });
  const headers = result.meta.fields ?? [];
  return { sheetName, headers, rows: result.data };
}

export function parseXlsxBuffer(fileName: string, buf: ArrayBuffer): ParsedFile {
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const sheets: ParsedSheet[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "", raw: true });
    const headers = json.length ? Object.keys(json[0]) : [];
    return { sheetName: name, headers, rows: json };
  });
  return { fileName, sheets };
}
