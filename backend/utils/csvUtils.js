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

module.exports = { csvCell, toCsv };
