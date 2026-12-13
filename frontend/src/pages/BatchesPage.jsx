import { useEffect, useState } from "react";
import { api, formatDate } from "../api";
import { AlertBanner, ConfirmModal, Modal, PageHeading, Panel, StatusBadge, Table } from "../components/Ui";

export function BatchesPage() {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [roster, setRoster] = useState(null);
  const [rosterDate, setRosterDate] = useState(new Date().toISOString().slice(0, 10));
  const [form, setForm] = useState({ batch_name: "", course_name: "", start_date: "", end_date: "", status: "Active" });
  const [editingId, setEditingId] = useState(null);
  const [editingForm, setEditingForm] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const load = () => {
    setLoading(true);
    api("/batches")
      .then((data) => setBatches(data.batches || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api("/batches")
      .then((data) => setBatches(data.batches || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/batches", { method: "POST", body: JSON.stringify(form) });
      setFeedback({ type: "success", text: "Batch created successfully" });
      setForm({ batch_name: "", course_name: "", start_date: "", end_date: "", status: "Active" });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmed = async () => {
    if (!confirmAction) return;
    setSubmitting(true);
    try {
      if (confirmAction.type === "delete") {
        await api(`/batches/${confirmAction.batch.batch_id}`, { method: "DELETE" });
        setFeedback({ type: "success", text: "Batch deleted" });
      } else {
        await api(`/batches/${confirmAction.batch.batch_id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: confirmAction.nextStatus })
        });
        setFeedback({ type: "success", text: `Batch status updated to ${confirmAction.nextStatus}` });
      }
      setConfirmAction(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const beginEdit = (batch) => {
    setEditingId(batch.batch_id);
    setEditingForm({
      batch_name: batch.batch_name,
      course_name: batch.course_name,
      start_date: formatDate(batch.start_date),
      end_date: formatDate(batch.end_date),
      status: batch.status
    });
  };

  const updateBatch = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api(`/batches/${editingId}`, { method: "PUT", body: JSON.stringify(editingForm) });
      setFeedback({ type: "success", text: "Batch updated successfully" });
      setEditingId(null);
      setEditingForm(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const viewRoster = async (batchId, dateOverride) => {
    try {
      const targetDate = dateOverride || rosterDate;
      setRoster(await api(`/attendance/batches/${batchId}/learners?date=${targetDate}`));
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const filteredBatches = batches.filter((batch) =>
    `${batch.batch_name} ${batch.course_name} ${batch.assigned_trainers || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <section>
      <PageHeading title="Batch Management" subtitle="Create and maintain training batches" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <div className="two-column">
        <Panel title="Create batch">
          <form onSubmit={submit} className="form-grid">
            {["batch_name", "course_name", "start_date", "end_date"].map((field) => (
              <label key={field}>
                {field.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                <input
                  type={field.includes("date") ? "date" : "text"}
                  value={form[field]}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  required
                />
              </label>
            ))}
            <label>
              Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option>Active</option>
                <option>Completed</option>
                <option>Inactive</option>
              </select>
            </label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>
                {submitting ? "Creating..." : "Create batch"}
              </button>
            </div>
          </form>
        </Panel>
        <Panel
          title="All batches"
          action={
            <input
              className="search-input"
              type="search"
              placeholder="Search batches..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          }
        >
          <Table
            loading={loading}
            columns={["ID", "Batch", "Course", "Schedule", "Trainers", "Learners", "Status", "Actions"]}
            rows={filteredBatches.map((batch) => {
              const nextStatus = batch.status === "Active" ? "Inactive" : "Active";
              return [
                `#${batch.batch_id}`,
                <strong>{batch.batch_name}</strong>,
                batch.course_name,
                `${formatDate(batch.start_date)} – ${formatDate(batch.end_date)}`,
                batch.assigned_trainers || <span className="muted">Unassigned</span>,
                batch.learner_count ?? 0,
                <StatusBadge key={`st-${batch.batch_id}`} value={batch.status} />,
                <div className="action-group" key={batch.batch_id}>
                  <button className="secondary compact" onClick={() => viewRoster(batch.batch_id)}>Roster</button>
                  <button className="secondary compact" onClick={() => beginEdit(batch)}>Edit</button>
                  <button
                    className="secondary compact"
                    onClick={() => setConfirmAction({ type: "status", batch, nextStatus })}
                  >
                    {batch.status === "Active" ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    className="danger compact"
                    onClick={() => setConfirmAction({ type: "delete", batch })}
                  >
                    Delete
                  </button>
                </div>
              ];
            })}
          />
        </Panel>
      </div>

      {roster && (
        <Modal title={`${roster.batch.batch_name} — Batch Roster`} onClose={() => setRoster(null)} wide>
          <div className="toolbar">
            <label>
              Roster date
              <input type="date" value={rosterDate} onChange={(e) => setRosterDate(e.target.value)} />
            </label>
            <button className="secondary" onClick={() => viewRoster(roster.batch.batch_id, rosterDate)}>
              Refresh roster
            </button>
          </div>
          <dl className="details compact-details">
            <dt>Course</dt><dd>{roster.batch.course_name}</dd>
            <dt>Status</dt><dd><StatusBadge value={roster.batch.status} /></dd>
          </dl>
          <h3 className="section-subheading">Assigned trainers</h3>
          <Table
            columns={["Name", "Email", "Mobile"]}
            rows={roster.trainers.map((trainer) => [trainer.full_name, trainer.email, trainer.mobile || "-"])}
          />
          <h3 className="section-subheading">Learners in batch</h3>
          <Table
            columns={["ID", "Name", "Email", "Mobile", "Status"]}
            rows={roster.learners.map((learner) => [
              `#${learner.learner_id}`,
              learner.full_name,
              learner.email,
              learner.mobile || "-",
              <StatusBadge key={learner.learner_id} value={learner.is_active ? "Active" : "Inactive"} />
            ])}
          />
        </Modal>
      )}

      {editingForm && (
        <Modal title="Edit Batch" onClose={() => { setEditingId(null); setEditingForm(null); }}>
          <form onSubmit={updateBatch} className="form-grid">
            {["batch_name", "course_name", "start_date", "end_date"].map((field) => (
              <label key={field}>
                {field.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                <input
                  type={field.includes("date") ? "date" : "text"}
                  value={editingForm[field] || ""}
                  onChange={(e) => setEditingForm({ ...editingForm, [field]: e.target.value })}
                  required
                />
              </label>
            ))}
            <label>
              Status
              <select
                value={editingForm.status}
                onChange={(e) => setEditingForm({ ...editingForm, status: e.target.value })}
              >
                <option>Active</option>
                <option>Completed</option>
                <option>Inactive</option>
              </select>
            </label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>{submitting ? "Saving..." : "Save changes"}</button>
              <button
                type="button"
                className="secondary"
                onClick={() => { setEditingId(null); setEditingForm(null); }}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirmAction && (
        <ConfirmModal
          title={confirmAction.type === "delete" ? "Delete Batch" : "Change Batch Status"}
          message={
            confirmAction.type === "delete"
              ? `Are you sure you want to delete "${confirmAction.batch.batch_name}"? Batches with attendance or assignment history cannot be deleted.`
              : `Change status of "${confirmAction.batch.batch_name}" to ${confirmAction.nextStatus}?`
          }
          confirmLabel={confirmAction.type === "delete" ? "Delete batch" : `Set ${confirmAction.nextStatus}`}
          tone={confirmAction.type === "delete" ? "danger" : "primary"}
          busy={submitting}
          onConfirm={executeConfirmed}
          onClose={() => setConfirmAction(null)}
        />
      )}
    </section>
  );
}
