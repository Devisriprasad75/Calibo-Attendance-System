const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const badgeHtml = (status) => {
  const s = String(status || "-");
  const lower = s.toLowerCase();
  let cls = "badge-muted";
  if (["present", "approved", "active"].includes(lower)) cls = "badge-success";
  else if (["absent", "rejected", "inactive"].includes(lower)) cls = "badge-danger";
  else if (["late", "pending"].includes(lower)) cls = "badge-warning";
  else if (["on leave", "completed"].includes(lower)) cls = "badge-info";
  return `<span class="badge ${cls}">${escapeHtml(s)}</span>`;
};

const renderTable = (headers, rows) => {
  if (!rows.length) {
    return `<p class="empty-note">No records available for the selected filters.</p>`;
  }
  const headHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const bodyHtml = rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${cell?.html ?? escapeHtml(cell)}</td>`).join("")}</tr>`
    )
    .join("");
  return `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
};

const renderKpis = (cards) =>
  `<div class="kpi-grid">${cards
    .map(
      (c) =>
        `<div class="kpi-card"><span>${escapeHtml(c.label)}</span><strong>${escapeHtml(c.value)}</strong></div>`
    )
    .join("")}</div>`;

const LOGO_SVG = `
<svg viewBox="0 0 120 120" width="38" height="38" xmlns="http://www.w3.org/2000/svg">
  <rect width="120" height="120" rx="26" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <path fill="#263386" d="M89.8 34.8 A41 41 0 1 0 88.4 86.9 Q74.5 73 74.5 60 A17 17 0 1 0 69.5 72 Q75 77 77.2 81.9 A29.5 29.5 0 1 1 80.7 41.8 Z"/>
  <path fill="#18B2B1" d="M94 46 Q83 60 94 74 L103.8 61.2 Q104.8 60 103.8 58.8 Z"/>
</svg>`;

const buildReportDocument = ({
  reportType,
  month,
  date,
  batchLabel,
  report = [],
  batchReport = [],
  daily = null,
  attendanceHistory = [],
  leaveHistory = [],
  formatDate
}) => {
  const generatedAt = new Date().toLocaleString();
  let title;
  let periodLabel = month;
  let bodySections;

  if (reportType === "daily" && daily) {
    title = "Daily Attendance Report";
    periodLabel = date;
    bodySections = `
      ${renderKpis([
        { label: "Present", value: daily.totals?.present ?? 0 },
        { label: "Late", value: daily.totals?.late ?? 0 },
        { label: "Absent", value: daily.totals?.absent ?? 0 },
        { label: "Approved Leave", value: daily.totals?.on_leave ?? 0 }
      ])}
      <h2>Learner Attendance</h2>
      ${renderTable(
        ["S.No", "Learner ID", "Learner", "Status", "Remarks"],
        (daily.learners || []).map((row, idx) => [
          idx + 1,
          `#${row.learner_id}`,
          row.full_name,
          { html: badgeHtml(row.status || "Not marked") },
          row.remarks || "-"
        ])
      )}
    `;
  } else if (reportType === "batch") {
    title = "Batch-wise Attendance Report";
    const totals = batchReport.reduce(
      (acc, r) => ({
        learners: acc.learners + Number(r.total_learners || 0),
        present: acc.present + Number(r.present_days || 0),
        absent: acc.absent + Number(r.absent_days || 0),
        leave: acc.leave + Number(r.approved_leave_days || 0),
        pctSum: acc.pctSum + Number(r.average_attendance_percentage || 0)
      }),
      { learners: 0, present: 0, absent: 0, leave: 0, pctSum: 0 }
    );
    const avgPct = batchReport.length ? `${(totals.pctSum / batchReport.length).toFixed(2)}%` : "0%";
    bodySections = `
      ${renderKpis([
        { label: "Batches", value: batchReport.length },
        { label: "Learners", value: totals.learners },
        { label: "Total Present", value: totals.present },
        { label: "Total Absent", value: totals.absent },
        { label: "Avg Attendance", value: avgPct }
      ])}
      <h2>Batch Summary</h2>
      ${renderTable(
        ["S.No", "Batch", "Course", "Status", "Learners", "Present", "Absent", "Late", "Approved Leave", "Average %"],
        batchReport.map((row, idx) => [
          idx + 1,
          row.batch_name,
          row.course_name,
          { html: badgeHtml(row.status) },
          row.total_learners,
          row.present_days,
          row.absent_days,
          row.late_days,
          row.approved_leave_days,
          `${row.average_attendance_percentage}%`
        ])
      )}
    `;
  } else if (reportType === "individual") {
    title = "Individual Learner Attendance Report";
    const profile = report[0] || {};
    bodySections = `
      <div class="profile-grid">
        <div><span>Learner ID</span><strong>#${escapeHtml(profile.learner_id || "-")}</strong></div>
        <div><span>Full Name</span><strong>${escapeHtml(profile.full_name || "-")}</strong></div>
        <div><span>Email</span><strong>${escapeHtml(profile.email || "-")}</strong></div>
        <div><span>Mobile</span><strong>${escapeHtml(profile.mobile || "-")}</strong></div>
        <div><span>Batch</span><strong>${escapeHtml(profile.batch_name || "-")}</strong></div>
        <div><span>Course</span><strong>${escapeHtml(profile.course_name || "-")}</strong></div>
        <div><span>Joining Date</span><strong>${escapeHtml(profile.joining_date || "-")}</strong></div>
        <div><span>Account Status</span><strong>${escapeHtml(profile.is_active ? "Active" : "Inactive")}</strong></div>
      </div>
      <h2>Monthly Attendance Summary</h2>
      ${renderTable(
        ["Batch", "Working Days", "Countable", "Present", "Absent", "Late", "Approved Leave", "Attendance %"],
        report.map((row) => [
          row.batch_name,
          row.total_working_days,
          row.countable_working_days,
          row.present_days,
          row.absent_days,
          row.late_days,
          row.approved_leave_days,
          `${row.attendance_percentage}%`
        ])
      )}
      <h2>Date-wise Attendance History</h2>
      ${renderTable(
        ["S.No", "Date", "Batch", "Status", "Remarks"],
        attendanceHistory.map((row, idx) => [
          idx + 1,
          formatDate(row.attendance_date),
          row.batch_name,
          { html: badgeHtml(row.status) },
          row.remarks || "-"
        ])
      )}
      <h2>Leave Application History</h2>
      ${renderTable(
        ["S.No", "Dates", "Type", "Reason", "Status", "Remarks"],
        leaveHistory.map((leave, idx) => [
          idx + 1,
          `${formatDate(leave.from_date)} to ${formatDate(leave.to_date)}`,
          leave.leave_type,
          leave.reason,
          { html: badgeHtml(leave.status) },
          leave.remarks || "-"
        ])
      )}
    `;
  } else {
    title = "Monthly Attendance Report";
    const totals = report.reduce(
      (acc, r) => ({
        present: acc.present + Number(r.present_days || 0),
        absent: acc.absent + Number(r.absent_days || 0),
        late: acc.late + Number(r.late_days || 0),
        leave: acc.leave + Number(r.approved_leave_days || 0),
        pctSum: acc.pctSum + Number(r.attendance_percentage || 0)
      }),
      { present: 0, absent: 0, late: 0, leave: 0, pctSum: 0 }
    );
    const avgPct = report.length ? `${(totals.pctSum / report.length).toFixed(2)}%` : "0%";
    bodySections = `
      ${renderKpis([
        { label: "Learners", value: report.length },
        { label: "Present Days", value: totals.present },
        { label: "Late Days", value: totals.late },
        { label: "Absent Days", value: totals.absent },
        { label: "Approved Leave", value: totals.leave },
        { label: "Average %", value: avgPct }
      ])}
      <h2>Learner Attendance Summary</h2>
      ${renderTable(
        ["S.No", "Learner", "Batch", "Working", "Countable", "Present", "Absent", "Late", "Leave", "Attendance %"],
        report.map((row, idx) => [
          idx + 1,
          row.full_name,
          row.batch_name,
          row.total_working_days,
          row.countable_working_days,
          row.present_days,
          row.absent_days,
          row.late_days,
          row.approved_leave_days,
          `${row.attendance_percentage}%`
        ])
      )}
    `;
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Calibo AI Academy - ${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      font-size: 12px;
      line-height: 1.45;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #263386;
      padding-bottom: 12px;
      margin-bottom: 14px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand h1 { margin: 0; font-size: 17px; color: #263386; }
    .brand p { margin: 2px 0 0; color: #475569; font-size: 11px; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .meta strong { color: #0f172a; font-size: 13px; display: block; margin-bottom: 2px; }
    h2 { font-size: 13px; margin: 16px 0 8px; color: #1e293b; text-transform: uppercase; letter-spacing: 0.4px; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));
      gap: 8px;
      margin-bottom: 12px;
    }
    .kpi-card {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .kpi-card span { display: block; font-size: 10px; color: #64748b; text-transform: uppercase; }
    .kpi-card strong { font-size: 16px; color: #0f172a; }
    .profile-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f8fafc;
      margin-bottom: 12px;
    }
    .profile-grid span { display: block; font-size: 10px; color: #64748b; text-transform: uppercase; }
    .profile-grid strong { font-size: 12px; color: #0f172a; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      font-size: 11px;
    }
    th { background: #f1f5f9; color: #334155; font-weight: 700; }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
    }
    .badge-success { background: #dcfce7; color: #166534; }
    .badge-danger { background: #fee2e2; color: #991b1b; }
    .badge-warning { background: #fef3c7; color: #92400e; }
    .badge-info { background: #e0f2fe; color: #075985; }
    .badge-muted { background: #f1f5f9; color: #475569; }
    .empty-note { color: #64748b; font-style: italic; margin: 6px 0 12px; }
    .doc-footer {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 10px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <div class="brand">
      ${LOGO_SVG}
      <div>
        <h1>Calibo AI Academy</h1>
        <p>Attendance &amp; Leave Tracking System</p>
      </div>
    </div>
    <div class="meta">
      <strong>${escapeHtml(title)}</strong>
      <span>Period: ${escapeHtml(periodLabel || "-")} &bull; Batch: ${escapeHtml(batchLabel || "All batches")}</span><br/>
      <span>Generated: ${escapeHtml(generatedAt)}</span>
    </div>
  </header>
  ${bodySections}
  <footer class="doc-footer">
    <span>Formula: (Present + Late) / Countable Working Days &times; 100 (Approved Leaves &amp; Holidays excluded)</span>
    <span>Calibo AI Academy</span>
  </footer>
</body>
</html>`;
};

export function printAttendancePdf(options) {
  const html = buildReportDocument(options);
  const frameId = "calibo-pdf-print-frame";
  window.document.getElementById(frameId)?.remove();

  const iframe = window.document.createElement("iframe");
  iframe.id = frameId;
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  iframe.srcdoc = html;

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      iframe.remove();
      return;
    }
    win.addEventListener(
      "afterprint",
      () => {
        window.setTimeout(() => iframe.remove(), 300);
      },
      { once: true }
    );
    window.setTimeout(() => {
      win.focus();
      win.print();
    }, 100);
  };

  window.document.body.appendChild(iframe);
}
