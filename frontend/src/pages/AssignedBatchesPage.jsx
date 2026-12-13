import { useEffect, useState } from "react";
import { api, formatDate } from "../api";
import { AlertBanner, PageHeading, Panel, StatusBadge, Table } from "../components/Ui";

export function AssignedBatchesPage() {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [roster, setRoster] = useState(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    api("/attendance/batches?include_all=1")
      .then((data) => setBatches(data.batches || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  const loadRoster = async (batchIdOverride) => {
    const targetId = batchIdOverride || selectedId;
    if (!targetId) return;
    setSelectedId(String(targetId));
    try {
      setRoster(await api(`/attendance/batches/${targetId}/learners?date=${date}`));
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  return (
    <section>
      <PageHeading title="My Assigned Batches" subtitle="View assigned batches, course schedules, and learner contact details" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <Panel title="Assigned batches">
        <div className="toolbar">
          <label>
            Roster date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Quick select batch
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              <option value="">Select batch</option>
              {batches.map((batch) => (
                <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
              ))}
            </select>
          </label>
          <button className="primary" onClick={() => loadRoster()} disabled={!selectedId}>View roster</button>
        </div>
        <Table
          loading={loading}
          columns={["ID", "Batch", "Course", "Schedule", "Status", "Action"]}
          rows={batches.map((batch) => [
            `#${batch.batch_id}`,
            <strong>{batch.batch_name}</strong>,
            batch.course_name,
            `${formatDate(batch.start_date)} – ${formatDate(batch.end_date)}`,
            <StatusBadge key={`st-${batch.batch_id}`} value={batch.status} />,
            <button
              type="button"
              className="secondary compact"
              key={`view-${batch.batch_id}`}
              onClick={() => loadRoster(batch.batch_id)}
            >
              View learners
            </button>
          ])}
          empty="No batches assigned to you yet"
        />
      </Panel>
      {roster && (
        <>
          <Panel title={`${roster.batch.batch_name} — Batch details`}>
            <dl className="details compact-details">
              <dt>Batch ID</dt><dd>#{roster.batch.batch_id}</dd>
              <dt>Course</dt><dd>{roster.batch.course_name}</dd>
              <dt>Schedule</dt><dd>{`${formatDate(roster.batch.start_date)} – ${formatDate(roster.batch.end_date)}`}</dd>
              <dt>Status</dt><dd><StatusBadge value={roster.batch.status} /></dd>
            </dl>
            <h3 className="section-subheading">Trainer team</h3>
            <Table
              columns={["Name", "Email", "Mobile"]}
              rows={roster.trainers.map((trainer) => [trainer.full_name, trainer.email, trainer.mobile || "-"])}
            />
          </Panel>
          <Panel title={`Learners in ${roster.batch.batch_name} (${roster.date})`}>
            <Table
              columns={["ID", "Name", "Email", "Mobile", "Account status"]}
              rows={roster.learners.map((learner) => [
                `#${learner.learner_id}`,
                <strong>{learner.full_name}</strong>,
                learner.email,
                learner.mobile || "-",
                <StatusBadge key={learner.learner_id} value={learner.is_active ? "Active" : "Inactive"} />
              ])}
            />
          </Panel>
        </>
      )}
    </section>
  );
}
