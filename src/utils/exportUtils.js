/**
 * Utilitas ekspor CSV (UTF-8 BOM untuk kompatibilitas Microsoft Excel),
 * parsing CSV import murid, dan pemicu cetak PDF berbasis @media print.
 */

function escapeCSVCell(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Mengunduh file CSV dengan UTF-8 BOM sehingga karakter & kolom terbaca rapi di Excel.
 */
export function exportToCSV(filename, headers, rows) {
  const safeFilename = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  const lines = [
    headers.map(escapeCSVCell).join(","),
    ...rows.map((row) => row.map(escapeCSVCell).join(",")),
  ];
  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", safeFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Mem-parse isi file CSV (mendukung pemisah koma ',' maupun titik koma ';').
 * Mengembalikan array objek berdasarkan header baris pertama.
 */
export function parseCSVText(text) {
  if (!text || typeof text !== "string") return { headers: [], rows: [] };
  const cleaned = text.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return { headers: [], rows: [] };

  const rawLines = cleaned.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (rawLines.length === 0) return { headers: [], rows: [] };

  // Deteksi delimiter otomatis dari baris header
  const firstLine = rawLines[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";

  const parseLine = (line) => {
    const result = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseLine(rawLines[0]).map((h) => h.toLowerCase());
  const rows = rawLines.slice(1).map((line, idx) => {
    const cols = parseLine(line);
    const obj = { _rowNumber: idx + 2 };
    headers.forEach((h, colIdx) => {
      obj[h] = cols[colIdx] ?? "";
    });
    return obj;
  });

  return { headers, rows };
}

/**
 * Membuka dialog cetak browser yang sudah ditata melalui aturan @media print.
 */
export function triggerPrintReport() {
  window.print();
}
