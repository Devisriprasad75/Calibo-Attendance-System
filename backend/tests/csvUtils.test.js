const test = require("node:test");
const assert = require("node:assert/strict");
const { csvCell, toCsv, parseCsv } = require("../utils/csvUtils");

test("csvCell escapes quotes and neutralizes spreadsheet formulas", () => {
    assert.equal(csvCell('Alice "A"'), '"Alice ""A"""');
    assert.equal(csvCell("=CMD()"), "\"'=CMD()\"");
    assert.equal(csvCell("+123"), "\"'+123\"");
    assert.equal(csvCell("-123"), "\"'-123\"");
    assert.equal(csvCell("@SUM(A1)"), "\"'@SUM(A1)\"");
});

test("toCsv formats header and rows consistently", () => {
    const csv = toCsv(["id", "name"], [{ id: 1, name: "John" }]);
    assert.equal(csv, 'id,name\n"1","John"');
});

test("parseCsv handles BOM, quoted commas, escaped quotes, and header normalization", () => {
    const parsed = parseCsv(
        '\uFEFF"Full Name",Email,Mobile,Joining Date\r\n"Mehta, ""Aarav""",aarav@calibo.com,9876543210,2026-12-24\r\n'
    );
    assert.deepEqual(parsed.headers, ["full_name", "email", "mobile", "joining_date"]);
    assert.equal(parsed.rows.length, 1);
    assert.deepEqual(parsed.rows[0], {
        _rowNumber: 2,
        full_name: 'Mehta, "Aarav"',
        email: "aarav@calibo.com",
        mobile: "9876543210",
        joining_date: "2026-12-24"
    });
});
