/**
 * Shared CSV serialization with spreadsheet formula-injection neutralization.
 */

const csvCell = (value) => {
    const text = String(value ?? "");
    const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safeText.replace(/"/g, '""')}"`;
};

const toCsv = (headers, rows) => [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))
].join("\n");

const parseCsvRows = (input) => {
    const text = String(input ?? "").replace(/^\uFEFF/, "");
    const rows = [];
    let currentRow = [];
    let currentCell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    currentCell += '"';
                    i += 1;
                } else {
                    inQuotes = false;
                }
            } else {
                currentCell += ch;
            }
            continue;
        }

        if (ch === '"') {
            inQuotes = true;
        } else if (ch === ",") {
            currentRow.push(currentCell.trim());
            currentCell = "";
        } else if (ch === "\r" || ch === "\n") {
            if (ch === "\r" && text[i + 1] === "\n") i += 1;
            currentRow.push(currentCell.trim());
            if (currentRow.some((cell) => cell !== "")) {
                rows.push(currentRow);
            }
            currentRow = [];
            currentCell = "";
        } else {
            currentCell += ch;
        }
    }

    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
    }
    return rows;
};

const normalizeHeader = (header) =>
    String(header ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

const parseCsv = (input) => {
    const matrix = parseCsvRows(input);
    if (matrix.length === 0) return { headers: [], rows: [] };

    const headers = matrix[0].map(normalizeHeader);
    const rows = matrix.slice(1).map((cells, index) => {
        const record = { _rowNumber: index + 2 };
        headers.forEach((header, colIdx) => {
            if (header) record[header] = (cells[colIdx] ?? "").trim();
        });
        return record;
    });
    return { headers, rows };
};

module.exports = { csvCell, toCsv, parseCsv };
