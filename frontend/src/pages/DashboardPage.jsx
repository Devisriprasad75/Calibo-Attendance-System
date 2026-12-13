import { useEffect, useState } from "react";
import { api, formatDate } from "../api";
import { AlertBanner, Card, PageHeading, Panel, ProgressBar, StatusBadge, Table } from "../components/Ui";

export function DashboardPage({ role, onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/dashboards/${role}`)
      .then((result) => setData(result.dashboard))
      .catch((err) => setError(err.message));
  }, [role]);

  if (error) return <AlertBanner feedback={{ type: "error", text: error }} />;
  if (!data) return <div className="loading">Loading dashboard...</div>;

  if (role === "admin") {
    return (
      <section>
        <PageHeading
          title="Admin Dashboard"
          subtitle="Live overview of academy operations"
          action={
            <div className="action-group">
              <button className="secondary" onClick={() => onNavigate("attendance")}>Mark attendance</button>
              <button className="primary" onClick={() => onNavigate("reports")}>View reports</button>
            </div>
          }
        />
        <div className="stats-grid">
          <Card title="Active learners" value={data.total_learners} tone="indigo" />
          <Card title="Active trainers" value={data.total_trainers} tone="blue" />
          <Card title="Active batches" value={data.active_batches} tone="purple" />
          <Card title="Present today" value={data.today_present} tone="emerald" detail="Includes Present & Late" />
          <Card title="Absent today" value={data.today_absent} tone="rose" />
          <Card title="On leave today" value={data.today_on_leave} tone="sky" />
          <Card title="Pending leaves" value={data.pending_leave_applications} tone="amber" />
          <Card title="Overall attendance" value={`${data.overall_attendance_percentage ?? 0}%`} tone="emerald" />
        </div>
        <div className="two-column equal-columns">
          <Panel
            title="Active batches today"
            action={<button className="secondary compact" onClick={() => onNavigate("batches")}>Manage batches</button>}
          >
            <Table
              columns={["Batch", "Course", "Trainers", "Learners", "Marked today"]}
              rows={(data.batch_overview || []).map((batch) => [
                <strong>{batch.batch_name}</strong>,
                batch.course_name,
                batch.assigned_trainers || <span className="muted">Unassigned</span>,
                batch.learner_count ?? 0,
                `${batch.today_marked_count ?? 0} / ${batch.learner_count ?? 0}`
              ])}
              empty="No active batches configured"
            />
          </Panel>
          <Panel
            title="Recent pending leave requests"
            action={<button className="secondary compact" onClick={() => onNavigate("leaves")}>Review all</button>}
          >
            <Table
              columns={["Learner", "Batch", "Dates", "Type", "Reason"]}
              rows={(data.recent_pending_leaves || []).map((leave) => [
                <strong>{leave.full_name}</strong>,
                leave.batch_name || "-",
                `${formatDate(leave.from_date)} – ${formatDate(leave.to_date)}`,
                leave.leave_type,
                <span key={leave.leave_id} className="truncate-cell" title={leave.reason}>{leave.reason}</span>
              ])}
              empty="No pending leave requests"
            />
          </Panel>
        </div>
      </section>
    );
  }

  if (role === "trainer") {
    return (
      <section>
        <PageHeading
          title="Trainer Dashboard"
          subtitle="Your assigned batches and today's attendance snapshot"
          action={
            <div className="action-group">
              <button className="secondary" onClick={() => onNavigate("leaves")}>Leave requests</button>
              <button className="primary" onClick={() => onNavigate("attendance")}>Mark attendance</button>
            </div>
          }
        />
        <div className="stats-grid">
          <Card title="Assigned batches" value={data.assigned_batches?.length} tone="indigo" />
          <Card title="Active learners" value={data.learner_count} tone="blue" />
          <Card title="Present today" value={data.today_present} tone="emerald" />
          <Card title="Absent today" value={data.today_absent} tone="rose" />
          <Card title="On leave today" value={data.today_on_leave} tone="sky" />
          <Card title="Pending leaves" value={data.pending_leave_applications} tone="amber" />
        </div>
        <Panel
          title="Assigned batches"
          action={<button className="secondary compact" onClick={() => onNavigate("assigned-batches")}>View rosters</button>}
        >
          <Table
            columns={["Batch", "Course", "Learners", "Status", "Attendance"]}
            rows={(data.assigned_batches || []).map((batch) => [
              <strong>{batch.batch_name}</strong>,
              batch.course_name || "-",
              batch.learner_count ?? 0,
              <StatusBadge key={`st-${batch.batch_id}`} value={batch.status || "Active"} />,
              batch.attendance_percentage === null ? "No attendance yet" : <strong>{batch.attendance_percentage}%</strong>
            ])}
          />
        </Panel>
      </section>
    );
  }

  return (
    <section>
      <PageHeading
        title="Learner Dashboard"
        subtitle="Your attendance summary and recent activity"
        action={
          <div className="action-group">
            <button className="secondary" onClick={() => onNavigate("attendance")}>View calendar</button>
            <button className="primary" onClick={() => onNavigate("leaves")}>Apply for leave</button>
          </div>
        }
      />
      <div className="stats-grid">
        <Card title="Attendance" value={`${data.attendance_percentage ?? 0}%`} tone="indigo" />
        <Card title="Working days" value={data.total_working_days} tone="blue" />
        <Card title="Present" value={data.present_days} tone="emerald" />
        <Card title="Absent" value={data.absent_days} tone="rose" />
        <Card title="Late" value={data.late_days} tone="amber" />
        <Card title="Approved leave" value={data.approved_leave_days} tone="sky" />
        <Card title="Pending leave" value={data.pending_leave_applications} tone="purple" />
      </div>
      <Panel title="Attendance standing">
        <ProgressBar value={data.attendance_percentage ?? 0} target={75} label="Overall academy attendance target" />
      </Panel>
      <div className="two-column equal-columns">
        <Panel title="Enrollment profile">
          <dl className="details">
            <dt>Learner ID</dt><dd>#{data.profile?.learner_id}</dd>
            <dt>Name</dt><dd>{data.profile?.full_name}</dd>
            <dt>Email</dt><dd>{data.profile?.email}</dd>
            <dt>Batch</dt><dd>{data.batch?.batch_name || "Not assigned"}</dd>
            <dt>Course</dt><dd>{data.batch?.course_name || "-"}</dd>
          </dl>
        </Panel>
        <Panel title="Recent attendance">
          <Table
            columns={["Date", "Status", "Remarks"]}
            rows={(data.recent_attendance || []).map((row, idx) => [
              formatDate(row.attendance_date),
              <StatusBadge key={idx} value={row.status} />,
              row.remarks || "-"
            ])}
          />
        </Panel>
      </div>
    </section>
  );
}
