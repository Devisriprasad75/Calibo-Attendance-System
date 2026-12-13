/**
 * Shared date formatting and validation helpers.
 */

const isValidDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const isPositiveId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;

const toDateOnly = (value) => {
    if (!value) return "";
    if (value instanceof Date) {
        const y = value.getFullYear();
        const m = String(value.getMonth() + 1).padStart(2, "0");
        const d = String(value.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    return String(value).slice(0, 10);
};

const getLocalToday = () => toDateOnly(new Date());

const daysBetweenDates = (earlierDate, laterDate) => {
    const start = new Date(`${toDateOnly(earlierDate)}T00:00:00Z`);
    const end = new Date(`${toDateOnly(laterDate)}T00:00:00Z`);
    return Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
};

const getDateRange = (month, date) => {
    if (date) return { startDate: date, endDate: date };
    if (month) {
        const startDate = `${month}-01`;
        const end = new Date(`${startDate}T00:00:00Z`);
        end.setUTCMonth(end.getUTCMonth() + 1);
        end.setUTCDate(0);
        return { startDate, endDate: end.toISOString().slice(0, 10) };
    }
    return { startDate: "1000-01-01", endDate: getLocalToday() };
};

module.exports = {
    isValidDate,
    isPositiveId,
    toDateOnly,
    getLocalToday,
    daysBetweenDates,
    getDateRange
};
