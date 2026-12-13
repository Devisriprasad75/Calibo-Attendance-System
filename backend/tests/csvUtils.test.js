const test = require("node:test");
const assert = require("node:assert/strict");
const { csvCell, toCsv } = require("../utils/csvUtils");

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
