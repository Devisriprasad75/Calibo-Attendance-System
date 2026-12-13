import { useEffect, useState } from "react";
import { api, formatDate } from "../api";
import { AlertBanner, ConfirmModal, Modal, PageHeading, Panel, Table } from "../components/Ui";

export function HolidaysPage() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ holiday_name: "", holiday_date: "", description: "" });
  const [editingId, setEditingId] = useState(null);
  const [editingForm, setEditingForm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const load = () => {
    setLoading(true);
    api("/holidays")
      .then((data) => setHolidays(data.holidays || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api("/holidays")
      .then((data) => setHolidays(data.holidays || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/holidays", { method: "POST", body: JSON.stringify(form) });
      setFeedback({ type: "success", text: "Holiday created" });
      setForm({ holiday_name: "", holiday_date: "", description: "" });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const beginEdit = (holiday) => {
    setEditingId(holiday.holiday_id);
    setEditingForm({
      holiday_name: holiday.holiday_name || "",
      holiday_date: formatDate(holiday.holiday_date),
      description: holiday.description || ""
    });
  };

  const updateHoliday = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api(`/holidays/${editingId}`, { method: "PUT", body: JSON.stringify(editingForm) });
      setFeedback({ type: "success", text: "Holiday updated" });
      setEditingId(null);
      setEditingForm(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api(`/holidays/${deleteTarget.holiday_id}`, { method: "DELETE" });
      setFeedback({ type: "success", text: "Holiday deleted" });
      setDeleteTarget(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <PageHeading title="Holiday Management" subtitle="Maintain non-working academy dates" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <div className="two-column">
        <Panel title="Add holiday">
          <form onSubmit={submit} className="form-grid">
            <label>Holiday name<input value={form.holiday_name} onChange={(e) => setForm({ ...form, holiday_name: e.target.value })} required /></label>
            <label>Date<input type="date" value={form.holiday_date} onChange={(e) => setForm({ ...form, holiday_date: e.target.value })} required /></label>
            <label className="span-full">Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>{submitting ? "Adding..." : "Add holiday"}</button>
            </div>
          </form>
        </Panel>
        <Panel title="Holidays">
          <Table
            loading={loading}
            columns={["Holiday", "Date", "Description", "Actions"]}
            rows={holidays.map((holiday) => [
              <strong>{holiday.holiday_name}</strong>,
              formatDate(holiday.holiday_date),
              holiday.description || "-",
              <div className="action-group" key={holiday.holiday_id}>
                <button className="secondary compact" onClick={() => beginEdit(holiday)}>Edit</button>
                <button className="danger compact" onClick={() => setDeleteTarget(holiday)}>Delete</button>
              </div>
            ])}
          />
        </Panel>
      </div>
      {editingForm && (
        <Modal title="Edit Holiday" onClose={() => { setEditingId(null); setEditingForm(null); }}>
          <form onSubmit={updateHoliday} className="form-grid">
            <label>Holiday name<input value={editingForm.holiday_name} onChange={(e) => setEditingForm({ ...editingForm, holiday_name: e.target.value })} required /></label>
            <label>Date<input type="date" value={editingForm.holiday_date} onChange={(e) => setEditingForm({ ...editingForm, holiday_date: e.target.value })} required /></label>
            <label className="span-full">Description<input value={editingForm.description} onChange={(e) => setEditingForm({ ...editingForm, description: e.target.value })} /></label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>{submitting ? "Saving..." : "Save changes"}</button>
              <button type="button" className="secondary" onClick={() => { setEditingId(null); setEditingForm(null); }}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
      {deleteTarget && (
        <ConfirmModal
          title="Delete Holiday"
          message={`Delete holiday "${deleteTarget.holiday_name}" (${formatDate(deleteTarget.holiday_date)})?`}
          confirmLabel="Delete holiday"
          busy={submitting}
          onConfirm={executeDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </section>
  );
}
