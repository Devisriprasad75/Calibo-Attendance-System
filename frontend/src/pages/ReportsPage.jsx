import { useEffect, useState } from "react";
import { api, downloadAuthorizedFile, formatDate, notify } from "../api";
import { BatchBarChart, StatusDonutChart } from "../components/Charts";
import { AlertBanner, Card, PageHeading, Panel, StatusBadge, Table } from "../components/Ui";
import { printAttendancePdf } from "../utils/pdfReport";

export function ReportsPage({ role }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [batchId, setBatchId] = useState("");
  const [learnerId, setLearnerId] = useState("");
  const [reportType, setReportType] = useState(role === "learner" ? "individual" : "monthly");
  const [batches, setBatches] = useState([]);
  const [learnerOptions, setLearnerOptions] = useState([]);
  const [report, setReport] = useState([]);
  const [batchReport, setBatchReport] = useState([]);
  const [daily, setDaily] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [leaveHistory, setLeaveHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (role !== "learner") {
      api("/attendance/batches?include_all=1")
        .then((data) => setBatches(data.batches || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
    }
  }, [role]);

  useEffect(() => {
    if (role === "learner" || reportType === "daily" || reportType === "batch") return;
    if (role === "admin" && !batchId) {
      api("/learners")
        .then((data) => setLearnerOptions(data.learners || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      return;
    }
    const query = `?month=${month}${batchId ? `&batch_id=${batchId}` : ""}`;
    api(`/reports${query}`)
      .then((data) => {
        const unique = [];
        const seen = new Set();
        (data.report || []).forEach((row) => {
          if (!seen.has(row.learner_id)) {
            seen.add(row.learner_id);
            unique.push(row);
          }
        });
        setLearnerOptions(unique);
      })
      .catch((err) => setFeedback({ type: "error", text: err.message }));
  }, [role, reportType, month, batchId]);

  const load = async () => {
    setFeedback(null);
    setLoading(true);
    try {
      if (reportType === "daily") {
        if (!batchId) {
          setFeedback({ type: "info", text: "Select a batch to generate the daily report" });
          return;
        }
        const data = await api(`/reports/daily?date=${date}&batch_id=${batchId}`);
        setDaily(data);
        return;
      }

      if (reportType === "batch") {
        const query = `?month=${month}${batchId ? `&batch_id=${batchId}` : ""}`;
        const data = await api(`/reports/batch${query}`);
        setBatchReport(data.report || []);
        return;
      }

      const selectedLearner = role === "learner" ? "" : learnerId;
      if (reportType === "individual" && role !== "learner" && !selectedLearner) {
        setFeedback({ type: "info", text: "Select a learner to generate the individual report" });
        return;
      }
      const query = `?month=${month}${batchId ? `&batch_id=${batchId}` : ""}${selectedLearner ? `&learner_id=${selectedLearner}` : ""}`;
      const data = await api(`/reports${query}`);
      setReport(data.report || []);

      if (reportType === "individual" && (selectedLearner || role === "learner")) {
        const historyQuery = role === "learner" ? `?month=${month}` : `?learner_id=${selectedLearner}&month=${month}`;
        const [attendanceData, leaveData] = await Promise.all([
          api(`/attendance/history${historyQuery}`),
          api(role === "learner" ? "/leaves/mine" : `/leaves?learner_id=${selectedLearner}`)
        ]);
        setAttendanceHistory(attendanceData.history || []);
        setLeaveHistory(leaveData.leaves || []);
      }
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (reportType === "daily") {
      if (!batchId) return;
      api(`/reports/daily?date=${date}&batch_id=${batchId}`)
        .then((data) => setDaily(data))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      return;
    }

    if (reportType === "batch") {
      const query = `?month=${month}${batchId ? `&batch_id=${batchId}` : ""}`;
      api(`/reports/batch${query}`)
        .then((data) => setBatchReport(data.report || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      return;
    }

    const selectedLearner = role === "learner" ? "" : learnerId;
    if (reportType === "individual" && role !== "learner" && !selectedLearner) return;
    const query = `?month=${month}${batchId ? `&batch_id=${batchId}` : ""}${selectedLearner ? `&learner_id=${selectedLearner}` : ""}`;
    api(`/reports${query}`)
      .then((data) => setReport(data.report || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }));

    if (reportType === "individual" && (selectedLearner || role === "learner")) {
      const historyQuery = role === "learner" ? `?month=${month}` : `?learner_id=${selectedLearner}&month=${month}`;
      Promise.all([
        api(`/attendance/history${historyQuery}`),
        api(role === "learner" ? "/leaves/mine" : `/leaves?learner_id=${selectedLearner}`)
      ])
        .then(([attendanceData, leaveData]) => {
          setAttendanceHistory(attendanceData.history || []);
          setLeaveHistory(leaveData.leaves || []);
        })
        .catch((err) => setFeedback({ type: "error", text: err.message }));
    }
  }, [reportType, role, month, batchId, learnerId, date]);

  const exportCsv = async () => {
    setFeedback(null);
    if (reportType === "daily" && !batchId) {
      setFeedback({ type: "info", text: "Select a batch before exporting the daily report." });
      return;
    }
    if (reportType === "individual" && role !== "learner" && !learnerId) {
      setFeedback({ type: "info", text: "Select a learner before exporting the individual report." });
      return;
    }
    try {
      let query;
      if (reportType === "daily") {
        query = `/reports/daily?date=${date}&batch_id=${batchId}&format=csv`;
      } else if (reportType === "batch") {
        query = `/reports/batch?month=${month}${batchId ? `&batch_id=${batchId}` : ""}&format=csv`;
      } else {
        query = `/reports?month=${month}${batchId ? `&batch_id=${batchId}` : ""}${reportType === "individual" && learnerId ? `&learner_id=${learnerId}` : ""}&format=csv`;
      }
      const filename =
        reportType === "daily"
          ? "daily-attendance-report.csv"
          : reportType === "batch"
            ? "batch-attendance-report.csv"
            : "attendance-report.csv";
      await downloadAuthorizedFile(query, filename);
      notify("success", `Exported ${filename}`);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const exportPdf = () => {
    setFeedback(null);
    if (reportType === "daily" && (!batchId || !daily)) {
      setFeedback({ type: "info", text: "Select a batch and load the daily report before exporting PDF." });
      return;
    }
    if (reportType === "individual" && role !== "learner" && !learnerId) {
      setFeedback({ type: "info", text: "Select a learner before exporting the individual PDF report." });
      return;
    }
    if (reportType === "monthly" && report.length === 0) {
      setFeedback({ type: "info", text: "No monthly report rows available to export." });
      return;
    }
    if (reportType === "batch" && batchReport.length === 0) {
      setFeedback({ type: "info", text: "No batch report rows available to export." });
      return;
    }
    if (reportType === "individual" && report.length === 0) {
      setFeedback({ type: "info", text: "No individual report data available to export." });
      return;
    }

    const selectedBatch = batches.find((b) => String(b.batch_id) === String(batchId));
    printAttendancePdf({
      reportType,
      month,
      date,
      batchLabel: selectedBatch ? selectedBatch.batch_name : "All batches",
      report,
      batchReport,
      daily,
      attendanceHistory,
      leaveHistory,
      formatDate
    });
    notify("info", "Opening formatted PDF print dialog (choose 'Save as PDF')");
  };

  const batchSummaryTotals = batchReport.reduce(
    (total, row) => ({
      learners: total.learners + Number(row.total_learners || 0),
      present: total.present + Number(row.present_days || 0),
      absent: total.absent + Number(row.absent_days || 0),
      leave: total.leave + Number(row.approved_leave_days || 0),
      percentage: total.percentage + Number(row.average_attendance_percentage || 0)
    }),
    { learners: 0, present: 0, absent: 0, leave: 0, percentage: 0 }
  );
  const individualProfile = report[0] || null;

  return (
    <section>
      <PageHeading title="Reports & Analytics" subtitle="Daily, monthly, batch-wise, and individual attendance reports" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <Panel
        title="Attendance reports"
        action={
          <div className="panel-action-row">
            <button type="button" className="secondary" onClick={exportCsv}>Export CSV</button>
            <button type="button" className="primary" onClick={exportPdf}>Export PDF</button>
          </div>
        }
      >
        <div className="toolbar">
          {role !== "learner" && (
            <label>
              Report
              <select value={reportType} onChange={(e) => { setReportType(e.target.value); setFeedback(null); }}>
                <option value="monthly">Monthly attendance</option>
                <option value="daily">Daily attendance</option>
                <option value="individual">Individual learner</option>
                <option value="batch">Batch summary</option>
              </select>
            </label>
          )}
          {reportType === "daily" ? (
            <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          ) : (
            <label>Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
          )}
          {role !== "learner" && (
            <label>
              Batch
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                <option value="">All batches</option>
                {batches.map((batch) => (
                  <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
                ))}
              </select>
            </label>
          )}
          {reportType === "individual" && role !== "learner" && (
            <label>
              Learner
              <select value={learnerId} onChange={(e) => setLearnerId(e.target.value)}>
                <option value="">Select learner</option>
                {learnerOptions.map((learner) => (
                  <option value={learner.learner_id} key={learner.learner_id}>{learner.full_name}</option>
                ))}
              </select>
            </label>
          )}
          <button className="primary" onClick={load} disabled={loading}>
            {loading ? "Loading..." : "Generate report"}
          </button>
        </div>

        {reportType === "daily" && daily && (
          <>
            <div className="stats-grid">
              <Card title="Present" value={daily.totals.present} tone="emerald" />
              <Card title="Absent" value={daily.totals.absent} tone="rose" />
              <Card title="Late" value={daily.totals.late} tone="amber" />
              <Card title="On approved leave" value={daily.totals.on_leave} tone="sky" />
            </div>
            <div className="chart-panel-box">
              <StatusDonutChart
                present={daily.totals.present}
                late={daily.totals.late}
                absent={daily.totals.absent}
                onLeave={daily.totals.on_leave}
              />
            </div>
            <Table
              loading={loading}
              columns={["ID", "Learner", "Status", "Remarks"]}
              rows={daily.learners.map((learner) => [
                `#${learner.learner_id}`,
                <strong>{learner.full_name}</strong>,
                <StatusBadge key={learner.learner_id} value={learner.status || "Not marked"} />,
                learner.remarks || "-"
              ])}
            />
          </>
        )}

        {reportType === "monthly" && (
          <Table
            loading={loading}
            columns={["Learner", "Batch", "Working days", "Countable", "Present", "Absent", "Late", "Approved leave", "Percentage"]}
            rows={report.map((row) => [
              <strong>{row.full_name}</strong>,
              row.batch_name,
              row.total_working_days,
              row.countable_working_days,
              row.present_days,
              row.absent_days,
              row.late_days,
              row.approved_leave_days,
              <strong>{row.attendance_percentage}%</strong>
            ])}
          />
        )}

        {reportType === "batch" && (
          <>
            <div className="stats-grid">
              <Card title="Batches" value={batchReport.length} tone="indigo" />
              <Card title="Learners" value={batchSummaryTotals.learners} tone="blue" />
              <Card title="Present" value={batchSummaryTotals.present} tone="emerald" />
              <Card title="Absent" value={batchSummaryTotals.absent} tone="rose" />
              <Card title="Approved leave" value={batchSummaryTotals.leave} tone="sky" />
              <Card
                title="Average attendance"
                value={batchReport.length ? `${(batchSummaryTotals.percentage / batchReport.length).toFixed(2)}%` : "0%"}
                tone="indigo"
              />
            </div>
            <div className="chart-panel-box">
              <BatchBarChart
                items={batchReport.map((row) => ({
                  label: row.batch_name,
                  value: row.average_attendance_percentage,
                  caption: `${row.course_name} • ${row.total_learners} learners`
                }))}
              />
            </div>
            <Table
              loading={loading}
              columns={["ID", "Batch", "Course", "Status", "Learners", "Present", "Absent", "Late", "Approved leave", "Average attendance"]}
              rows={batchReport.map((row) => [
                `#${row.batch_id}`,
                <strong>{row.batch_name}</strong>,
                row.course_name,
                <StatusBadge key={`b-${row.batch_id}`} value={row.status} />,
                row.total_learners,
                row.present_days,
                row.absent_days,
                row.late_days,
                row.approved_leave_days,
                <strong>{row.average_attendance_percentage}%</strong>
              ])}
            />
          </>
        )}

        {reportType === "individual" && (
          <>
            {individualProfile && (
              <dl className="details report-profile">
                <dt>Learner ID</dt><dd>#{individualProfile.learner_id}</dd>
                <dt>Full name</dt><dd>{individualProfile.full_name}</dd>
                <dt>Email</dt><dd>{individualProfile.email || "-"}</dd>
                <dt>Mobile</dt><dd>{individualProfile.mobile || "-"}</dd>
                <dt>Joining date</dt><dd>{individualProfile.joining_date || "-"}</dd>
                <dt>Batch</dt><dd>{individualProfile.batch_name || "-"}</dd>
                <dt>Course</dt><dd>{individualProfile.course_name || "-"}</dd>
                <dt>Account status</dt><dd><StatusBadge value={individualProfile.is_active ? "Active" : "Inactive"} /></dd>
              </dl>
            )}
            <Table
              loading={loading}
              columns={["Learner", "Batch", "Working days", "Countable", "Present", "Absent", "Late", "Approved leave", "Percentage"]}
              rows={report.map((row) => [
                <strong>{row.full_name}</strong>,
                row.batch_name,
                row.total_working_days,
                row.countable_working_days,
                row.present_days,
                row.absent_days,
                row.late_days,
                row.approved_leave_days,
                <strong>{row.attendance_percentage}%</strong>
              ])}
            />
            <h3 className="section-subheading">Date-wise attendance history</h3>
            <Table
              columns={["Date", "Batch", "Status", "Remarks"]}
              rows={attendanceHistory.map((row, idx) => [
                formatDate(row.attendance_date),
                row.batch_name,
                <StatusBadge key={idx} value={row.status} />,
                row.remarks || "-"
              ])}
            />
            <h3 className="section-subheading">Leave history</h3>
            <Table
              columns={["Dates", "Type", "Reason", "Status", "Remarks"]}
              rows={leaveHistory.map((leave) => [
                `${formatDate(leave.from_date)} – ${formatDate(leave.to_date)}`,
                leave.leave_type,
                leave.reason,
                <StatusBadge key={leave.leave_id} value={leave.status} />,
                leave.remarks || "-"
              ])}
            />
          </>
        )}
      </Panel>
    </section>
  );
}
