import { useEffect, useState } from "react";
import { api, formatDate, formatDateTime } from "../api";
import {
  AlertBanner,
  Card,
  Modal,
  PageHeading,
  Panel,
  SegmentedStatus,
  StatusBadge,
  Table
} from "../components/Ui";

export function AttendancePage({ role }) {
  const [batches, setBatches] = useState([]);
  const [allBatches, setAllBatches] = useState([]);
  const [learnerOptions, setLearnerOptions] = useState([]);
  const [batchId, setBatchId] = useState("");
  const [historyBatchId, setHistoryBatchId] = useState("");
  const [historyLearnerId, setHistoryLearnerId] = useState("");
  const [historyStatus, setHistoryStatus] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendanceMonth, setAttendanceMonth] = useState(new Date().toISOString().slice(0, 7));
  const [historyDate, setHistoryDate] = useState("");
  const [historyMonth, setHistoryMonth] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [learners, setLearners] = useState([]);
  const [dailyHoliday, setDailyHoliday] = useState(null);
  const [dailyBatch, setDailyBatch] = useState(null);
  const [status, setStatus] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [auditLogs, setAuditLogs] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [monthSummary, setMonthSummary] = useState(null);
  const [correctionModal, setCorrectionModal] = useState(null);
  const [selectedDay, setSelectedDay] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadHistory = () => {
    setHistoryLoading(true);
    const params = new URLSearchParams();
    if (historyBatchId) params.set("batch_id", historyBatchId);
    if (historyLearnerId) params.set("learner_id", historyLearnerId);
    if (historyDate) params.set("date", historyDate);
    if (historyMonth) params.set("month", historyMonth);
    api(`/attendance/history${params.size ? `?${params.toString()}` : ""}`)
      .then((data) => setHistory(data.history || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setHistoryLoading(false));
    if (role !== "learner") {
      api(`/attendance/audit-logs${historyBatchId ? `?batch_id=${historyBatchId}` : ""}`)
        .then((data) => setAuditLogs(data.logs || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
    }
  };

  useEffect(() => {
    if (role !== "learner") {
      api("/attendance/batches")
        .then((data) => setBatches(data.batches || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      api("/attendance/batches?include_all=1")
        .then((data) => setAllBatches(data.batches || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      if (role === "admin") {
        api("/learners")
          .then((data) => setLearnerOptions(data.learners || []))
          .catch((err) => setFeedback({ type: "error", text: err.message }));
      } else {
        api("/reports")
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
      }
    }
  }, [role]);

  useEffect(() => {
    if (role !== "learner") {
      api(`/attendance/audit-logs${historyBatchId ? `?batch_id=${historyBatchId}` : ""}`)
        .then((data) => setAuditLogs(data.logs || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
    }
    const params = new URLSearchParams();
    if (role === "learner") params.set("month", attendanceMonth);
    if (role !== "learner" && historyBatchId) params.set("batch_id", historyBatchId);
    if (role !== "learner" && historyLearnerId) params.set("learner_id", historyLearnerId);
    if (role !== "learner" && historyDate) params.set("date", historyDate);
    if (role !== "learner" && historyMonth) params.set("month", historyMonth);
    const historyQuery = params.size ? `?${params.toString()}` : "";
    api(`/attendance/history${historyQuery}`)
      .then((data) => setHistory(data.history || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setHistoryLoading(false));

    if (role === "learner") {
      api("/holidays")
        .then((data) => setHolidays(data.holidays || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      api("/leaves/mine")
        .then((data) => setPendingLeaves((data.leaves || []).filter((leave) => leave.status === "Pending")))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
      api(`/reports?month=${attendanceMonth}`)
        .then((data) => {
          const rows = data.report || [];
          if (rows.length === 0) {
            setMonthSummary(null);
            return;
          }
          const combined = rows.reduce(
            (acc, row) => ({
              total_working_days: acc.total_working_days + Number(row.total_working_days || 0),
              countable_working_days: acc.countable_working_days + Number(row.countable_working_days || 0),
              present_days: acc.present_days + Number(row.present_days || 0),
              absent_days: acc.absent_days + Number(row.absent_days || 0),
              late_days: acc.late_days + Number(row.late_days || 0),
              approved_leave_days: acc.approved_leave_days + Number(row.approved_leave_days || 0)
            }),
            {
              total_working_days: 0,
              countable_working_days: 0,
              present_days: 0,
              absent_days: 0,
              late_days: 0,
              approved_leave_days: 0
            }
          );
          const attended = combined.present_days + combined.late_days;
          combined.attendance_percentage = combined.countable_working_days
            ? Number(((attended / combined.countable_working_days) * 100).toFixed(2))
            : 0;
          setMonthSummary(combined);
        })
        .catch((err) => setFeedback({ type: "error", text: err.message }));
    }
  }, [role, historyBatchId, historyLearnerId, attendanceMonth, historyDate, historyMonth]);

  const load = async () => {
    if (!batchId) return;
    setFeedback(null);
    try {
      const data = await api(`/attendance/daily?batch_id=${batchId}&date=${date}`);
      setLearners(data.learners || []);
      setDailyHoliday(data.holiday || null);
      setDailyBatch(data.batch || null);
      const initial = {};
      const initialRemarks = {};
      data.learners?.forEach((learner) => {
        initial[learner.learner_id] = learner.on_leave ? "On Leave" : learner.status || "Present";
        initialRemarks[learner.learner_id] = learner.remarks || "";
      });
      setStatus(initial);
      setRemarksMap(initialRemarks);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const markAllStatus = (targetStatus) => {
    const next = { ...status };
    learners.forEach((learner) => {
      if (!learner.attendance_id && !learner.on_leave) {
        next[learner.learner_id] = targetStatus;
      }
    });
    setStatus(next);
  };

  const save = async () => {
    const pendingRecords = learners
      .filter((learner) => !learner.attendance_id)
      .map((learner) => ({
        learner_id: learner.learner_id,
        status: learner.on_leave ? "On Leave" : status[learner.learner_id] || "Present",
        remarks: remarksMap[learner.learner_id] || ""
      }));
    if (pendingRecords.length === 0) {
      setFeedback({ type: "info", text: "All learners already have attendance saved for this date." });
      return;
    }
    setSubmitting(true);
    try {
      const result = await api("/attendance", {
        method: "POST",
        body: JSON.stringify({
          batch_id: Number(batchId),
          attendance_date: date,
          records: pendingRecords
        })
      });
      setFeedback({ type: "success", text: result.message || "Attendance saved successfully" });
      load();
      loadHistory();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const openCorrection = (record) => {
    setCorrectionModal({
      attendance_id: record.attendance_id,
      learner_name: record.full_name,
      date: formatDate(record.attendance_date || date),
      status: record.status || "Present",
      remarks: record.remarks || ""
    });
  };

  const submitCorrection = async (event) => {
    event.preventDefault();
    if (!correctionModal) return;
    setSubmitting(true);
    try {
      await api(`/attendance/${correctionModal.attendance_id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: correctionModal.status,
          remarks: correctionModal.remarks
        })
      });
      setFeedback({ type: "success", text: "Attendance corrected and audit log recorded" });
      setCorrectionModal(null);
      loadHistory();
      if (batchId) load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const historyByDate = new Map(history.map((record) => [formatDate(record.attendance_date), record]));
  const holidayByDate = new Map(holidays.map((holiday) => [formatDate(holiday.holiday_date), holiday]));
  const holidayDates = new Set(holidayByDate.keys());
  const isPendingLeaveDate = (dayKey) =>
    pendingLeaves.some((leave) => dayKey >= formatDate(leave.from_date) && dayKey <= formatDate(leave.to_date));

  const [year, monthNumber] = attendanceMonth.split("-").map(Number);
  const numberOfDays = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstDayOffset = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const calendarCells = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: numberOfDays }, (_, index) => index + 1)
  ];

  if (role === "learner") {
    const activeDayKey = selectedDay || new Date().toISOString().slice(0, 10);
    const activeRecord = historyByDate.get(activeDayKey);
    const activeHoliday = holidayByDate.get(activeDayKey);
    const activePending = !activeRecord && !activeHoliday && isPendingLeaveDate(activeDayKey);

    return (
      <section>
        <PageHeading title="My Attendance" subtitle="Daily attendance lookup, monthly calendar, and percentage summary" />
        <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
        <Panel
          title="Monthly attendance"
          action={
            <label className="inline-filter">
              <span>Month</span>
              <input type="month" value={attendanceMonth} onChange={(e) => { setAttendanceMonth(e.target.value); setSelectedDay(""); }} />
            </label>
          }
        >
          <div className="stats-grid">
            <Card title="Working days" value={monthSummary?.total_working_days || 0} tone="blue" />
            <Card title="Present" value={monthSummary?.present_days || 0} tone="emerald" />
            <Card title="Absent" value={monthSummary?.absent_days || 0} tone="rose" />
            <Card title="Late" value={monthSummary?.late_days || 0} tone="amber" />
            <Card title="Approved leave" value={monthSummary?.approved_leave_days || 0} tone="sky" />
            <Card title="Attendance" value={`${monthSummary?.attendance_percentage || 0}%`} tone="indigo" />
          </div>
          <div className="calendar-grid">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <strong key={day} className="calendar-weekday">{day}</strong>
            ))}
            {calendarCells.map((day, index) => {
              if (!day) return <div className="calendar-cell calendar-empty" key={`empty-${index}`} />;
              const dayKey = `${attendanceMonth}-${String(day).padStart(2, "0")}`;
              const record = historyByDate.get(dayKey);
              const holiday = holidayDates.has(dayKey);
              const pendingLeave = !record && !holiday && isPendingLeaveDate(dayKey);
              const statusClass = record?.status
                ? `attendance-${record.status.toLowerCase().replaceAll(" ", "-")}`
                : holiday
                  ? "attendance-holiday"
                  : pendingLeave
                    ? "attendance-pending-leave"
                    : "attendance-unmarked";
              return (
                <button
                  type="button"
                  className={`calendar-cell calendar-btn ${statusClass} ${activeDayKey === dayKey ? "selected-day" : ""}`}
                  key={dayKey}
                  title={record?.remarks || ""}
                  onClick={() => setSelectedDay(dayKey)}
                >
                  <strong>{day}</strong>
                  <span>{record?.status || (holiday ? "Holiday" : pendingLeave ? "Pending leave" : "No record")}</span>
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span className="attendance-present">Present</span>
            <span className="attendance-absent">Absent</span>
            <span className="attendance-late">Late</span>
            <span className="attendance-on-leave">Approved leave</span>
            <span className="attendance-pending-leave">Pending leave</span>
            <span className="attendance-holiday">Holiday</span>
            <span className="attendance-unmarked">No record</span>
          </div>
        </Panel>
        <Panel
          title={`Daily attendance details (${activeDayKey})`}
          action={
            <label className="inline-filter">
              <span>Select date</span>
              <input
                type="date"
                value={activeDayKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedDay(val);
                  if (val && val.slice(0, 7) !== attendanceMonth) setAttendanceMonth(val.slice(0, 7));
                }}
              />
            </label>
          }
        >
          <dl className="details compact-details">
            <dt>Date</dt><dd>{activeDayKey}</dd>
            <dt>Status</dt>
            <dd>
              <StatusBadge
                value={
                  activeRecord?.status ||
                  (activeHoliday ? "Holiday" : activePending ? "Pending leave" : "No record")
                }
              />
            </dd>
            <dt>Batch</dt><dd>{activeRecord?.batch_name || "-"}</dd>
            <dt>Details / Remarks</dt>
            <dd>
              {activeRecord?.remarks ||
                activeHoliday?.holiday_name ||
                (activePending ? "Leave application is pending review" : "-")}
            </dd>
          </dl>
        </Panel>
        <Panel title="Attendance history">
          <Table
            loading={historyLoading}
            columns={["Date", "Batch", "Status", "Remarks"]}
            rows={history.map((record, idx) => [
              formatDate(record.attendance_date),
              record.batch_name,
              <StatusBadge key={idx} value={record.status} />,
              record.remarks || "-"
            ])}
          />
        </Panel>
      </section>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const isFutureDate = date > today;
  const isHolidayDate = Boolean(dailyHoliday);
  const isBatchActive = !dailyBatch || dailyBatch.status === "Active";
  const markingBlocked = isFutureDate || isHolidayDate || !isBatchActive;
  const hasUnmarkedLearners = learners.some((learner) => !learner.attendance_id);

  const filteredHistory = history.filter((record) => {
    const matchesStatus = !historyStatus || record.status === historyStatus;
    const matchesSearch = `${record.full_name} ${record.batch_name} ${record.status} ${record.remarks || ""}`
      .toLowerCase()
      .includes(historySearch.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <section>
      <PageHeading title="Attendance Management" subtitle="Mark daily attendance, review history, and track audit logs" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <Panel
        title="Daily attendance"
        action={
          hasUnmarkedLearners && !markingBlocked && (
            <div className="action-group">
              <button type="button" className="secondary compact" onClick={() => markAllStatus("Present")}>
                Mark all Present
              </button>
              <button type="button" className="secondary compact" onClick={() => markAllStatus("Absent")}>
                Mark all Absent
              </button>
            </div>
          )
        }
      >
        <div className="toolbar">
          <label>
            Batch
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">Select batch</option>
              {batches.map((batch) => (
                <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button className="primary" onClick={load} disabled={!batchId}>Load learners</button>
        </div>

        {dailyHoliday && (
          <AlertBanner
            feedback={{
              type: "info",
              text: `Academy holiday on ${date}: ${dailyHoliday.holiday_name}. Attendance marking is disabled.`
            }}
          />
        )}
        {isFutureDate && (
          <AlertBanner
            feedback={{
              type: "info",
              text: `Future date selected (${date}). Attendance can only be marked up to today.`
            }}
          />
        )}

        <Table
          columns={["Learner", "Current status", "Mark / Action", "Remarks"]}
          rows={learners.map((learner) => [
            <strong>{learner.full_name}</strong>,
            <StatusBadge
              key={`cur-${learner.learner_id}`}
              value={learner.status || (learner.on_leave ? "On Leave" : "Not marked")}
            />,
            learner.attendance_id ? (
              role === "trainer" && learner.status === "On Leave" ? (
                <span className="muted" key={`lock-${learner.learner_id}`}>Locked (Leave)</span>
              ) : (
                <button
                  type="button"
                  className="secondary compact"
                  key={`edit-${learner.learner_id}`}
                  onClick={() => openCorrection(learner)}
                >
                  Correct
                </button>
              )
            ) : learner.on_leave ? (
              <StatusBadge key={`lv-${learner.learner_id}`} value="On Leave" />
            ) : (
              <SegmentedStatus
                key={`seg-${learner.learner_id}`}
                value={status[learner.learner_id] || "Present"}
                disabled={markingBlocked}
                onChange={(val) => setStatus({ ...status, [learner.learner_id]: val })}
              />
            ),
            learner.attendance_id ? (
              learner.remarks || "-"
            ) : (
              <input
                key={`rem-${learner.learner_id}`}
                value={remarksMap[learner.learner_id] || ""}
                disabled={Boolean(learner.on_leave) || markingBlocked}
                placeholder="Optional remarks"
                onChange={(e) => setRemarksMap({ ...remarksMap, [learner.learner_id]: e.target.value })}
              />
            )
          ])}
          empty={batchId ? "Click Load learners to inspect the batch roster" : "Select a batch to mark daily attendance"}
        />
        {hasUnmarkedLearners && !markingBlocked && (
          <div className="panel-footer">
            <button className="primary" onClick={save} disabled={submitting}>
              {submitting ? "Saving..." : "Save daily attendance"}
            </button>
          </div>
        )}
      </Panel>

      <Panel
        title="Attendance history"
        action={
          <input
            className="search-input"
            type="search"
            placeholder="Search learner or remarks..."
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
          />
        }
      >
        <div className="toolbar">
          <label>
            Filter batch
            <select value={historyBatchId} onChange={(e) => setHistoryBatchId(e.target.value)}>
              <option value="">All batches</option>
              {allBatches.map((batch) => (
                <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
              ))}
            </select>
          </label>
          <label>
            Learner
            <select value={historyLearnerId} onChange={(e) => setHistoryLearnerId(e.target.value)}>
              <option value="">All learners</option>
              {learnerOptions.map((learner) => (
                <option value={learner.learner_id} key={learner.learner_id}>{learner.full_name}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={historyStatus} onChange={(e) => setHistoryStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option>Present</option>
              <option>Absent</option>
              <option>Late</option>
              <option>On Leave</option>
            </select>
          </label>
          <label>
            Date
            <input type="date" value={historyDate} onChange={(e) => setHistoryDate(e.target.value)} />
          </label>
          <label>
            Month
            <input type="month" value={historyMonth} onChange={(e) => setHistoryMonth(e.target.value)} />
          </label>
          {(historyBatchId || historyLearnerId || historyStatus || historyDate || historyMonth || historySearch) && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setHistoryBatchId("");
                setHistoryLearnerId("");
                setHistoryStatus("");
                setHistoryDate("");
                setHistoryMonth("");
                setHistorySearch("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        <Table
          loading={historyLoading}
          columns={["Date", "Learner", "Batch", "Status", "Remarks", "Action"]}
          rows={filteredHistory.map((record) => [
            formatDate(record.attendance_date),
            <strong>{record.full_name}</strong>,
            record.batch_name,
            <StatusBadge key={`hist-${record.attendance_id}`} value={record.status} />,
            record.remarks || "-",
            role === "trainer" && record.status === "On Leave" ? (
              <span className="muted" key={`lock-hist-${record.attendance_id}`}>Locked (Leave)</span>
            ) : (
              <button
                type="button"
                className="secondary compact"
                key={`corr-${record.attendance_id}`}
                onClick={() => openCorrection(record)}
              >
                Correct
              </button>
            )
          ])}
        />
      </Panel>

      <Panel title="Attendance audit logs">
        <Table
          columns={["Changed at", "Attendance date", "Learner", "Batch", "Old status", "New status", "Changed by", "Remarks"]}
          rows={auditLogs.map((log) => [
            formatDateTime(log.changed_at),
            formatDate(log.attendance_date),
            log.learner_name,
            log.batch_name,
            <StatusBadge key={`old-${log.log_id}`} value={log.old_status} />,
            <StatusBadge key={`new-${log.log_id}`} value={log.new_status} />,
            `${log.changed_by_email} (${log.changed_by_role})`,
            log.remarks || "-"
          ])}
        />
      </Panel>

      {correctionModal && (
        <Modal title={`Correct Attendance — ${correctionModal.learner_name}`} onClose={() => setCorrectionModal(null)}>
          <form onSubmit={submitCorrection} className="stack">
            <dl className="details compact-details">
              <dt>Date</dt><dd>{correctionModal.date}</dd>
            </dl>
            <label>
              <span>New status</span>
              <select
                value={correctionModal.status}
                onChange={(e) => setCorrectionModal({ ...correctionModal, status: e.target.value })}
              >
                <option>Present</option>
                <option>Absent</option>
                <option>Late</option>
                <option>On Leave</option>
              </select>
            </label>
            <label>
              <span>Remarks</span>
              <input
                value={correctionModal.remarks}
                onChange={(e) => setCorrectionModal({ ...correctionModal, remarks: e.target.value })}
                placeholder="Reason for correction"
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>
                {submitting ? "Saving..." : "Save correction"}
              </button>
              <button type="button" className="secondary" onClick={() => setCorrectionModal(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
