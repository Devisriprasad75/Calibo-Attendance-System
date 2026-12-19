import { useEffect, useState } from "react";
import { api, formatDate, notify } from "../api";
import { AlertBanner, Modal, PageHeading, Panel, StatusBadge, Table } from "../components/Ui";

export function PeoplePage({ kind }) {
  const isLearner = kind === "learner";
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingForm, setEditingForm] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const [historyData, setHistoryData] = useState(null);
  const [form, setForm] = useState(
    isLearner
      ? { full_name: "", email: "", mobile: "", password: "", joining_date: "" }
      : { full_name: "", email: "", mobile: "", password: "" }
  );
  const [feedback, setFeedback] = useState(null);
  const endpoint = `/${kind}s`;

  const load = () => {
    setLoading(true);
    api(endpoint)
      .then((data) => setPeople(data[kind === "learner" ? "learners" : "trainers"] || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api(endpoint)
      .then((data) => setPeople(data[kind === "learner" ? "learners" : "trainers"] || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, [endpoint, kind]);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api(endpoint, { method: "POST", body: JSON.stringify(form) });
      setFeedback({ type: "success", text: `${isLearner ? "Learner" : "Trainer"} registered successfully` });
      setForm(
        isLearner
          ? { full_name: "", email: "", mobile: "", password: "", joining_date: "" }
          : { full_name: "", email: "", mobile: "", password: "" }
      );
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const toggle = async (person) => {
    try {
      await api(`${endpoint}/${person[isLearner ? "learner_id" : "trainer_id"]}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !person.is_active })
      });
      setFeedback({
        type: "success",
        text: `${person.full_name} ${person.is_active ? "deactivated" : "activated"}`
      });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const beginEdit = (person) => {
    const id = person[isLearner ? "learner_id" : "trainer_id"];
    setEditingId(id);
    setEditingForm(
      isLearner
        ? {
            full_name: person.full_name || "",
            email: person.email || "",
            mobile: person.mobile || "",
            joining_date: formatDate(person.joining_date) === "-" ? "" : formatDate(person.joining_date)
          }
        : {
            full_name: person.full_name || "",
            email: person.email || "",
            mobile: person.mobile || ""
          }
    );
  };

  const updatePerson = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api(`${endpoint}/${editingId}`, { method: "PUT", body: JSON.stringify(editingForm) });
      setFeedback({ type: "success", text: `${isLearner ? "Learner" : "Trainer"} updated successfully` });
      setEditingId(null);
      setEditingForm(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const viewBatchHistory = async (person) => {
    try {
      const data = await api(`/learners/${person.learner_id}/assignments`);
      setHistoryData(data);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const submitPasswordReset = async (event) => {
    event.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      const data = await api(`/auth/users/${resetTarget.user_id}/reset-password`, {
        method: "PATCH",
        body: JSON.stringify({ new_password: resetPassword })
      });
      notify("success", data.message || "Password reset successfully");
      setResetTarget(null);
      setResetPassword("");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPeople = people.filter((person) =>
    `${person.full_name} ${person.email} ${person.batch_name || ""} ${person.assigned_batches || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <section>
      <PageHeading
        title={isLearner ? "Learner Management" : "Trainer Management"}
        subtitle={`Register and maintain ${kind} accounts`}
      />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <div className="two-column">
        <Panel title={`Register ${kind}`}>
          <form onSubmit={submit} className="form-grid">
            {Object.keys(form).map((field) => (
              <label key={field}>
                {field.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                <input
                  type={field === "password" ? "password" : field.includes("date") ? "date" : field === "email" ? "email" : "text"}
                  value={form[field]}
                  minLength={field === "password" ? 8 : undefined}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  required
                />
              </label>
            ))}
            <div className="form-actions">
              <button className="primary" disabled={submitting}>
                {submitting ? "Registering..." : "Register"}
              </button>
            </div>
          </form>
        </Panel>
        <Panel
          title={`All ${kind}s`}
          action={
            <input
              className="search-input"
              type="search"
              placeholder={`Search ${kind}s...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          }
        >
          <Table
            loading={loading}
            columns={
              isLearner
                ? ["ID", "Name", "Email", "Mobile", "Batch", "Course", "Joined", "Status", "Actions"]
                : ["ID", "Name", "Email", "Mobile", "Assigned batches", "Status", "Actions"]
            }
            rows={filteredPeople.map((person) => [
              `#${person[isLearner ? "learner_id" : "trainer_id"]}`,
              <strong>{person.full_name}</strong>,
              person.email,
              person.mobile || "-",
              ...(isLearner
                ? [
                    person.batch_name || <span className="muted">Unassigned</span>,
                    person.course_name || "-",
                    formatDate(person.joining_date)
                  ]
                : [person.assigned_batches || <span className="muted">Unassigned</span>]),
              <StatusBadge key={`st-${person.user_id}`} value={person.is_active ? "Active" : "Inactive"} />,
              <div className="action-group" key={person.user_id || person[isLearner ? "learner_id" : "trainer_id"]}>
                <button className="secondary compact" onClick={() => beginEdit(person)}>Edit</button>
                {isLearner && (
                  <button className="secondary compact" onClick={() => viewBatchHistory(person)}>History</button>
                )}
                {person.user_id && (
                  <button
                    className="secondary compact"
                    onClick={() => { setResetTarget(person); setResetPassword(""); }}
                  >
                    Reset password
                  </button>
                )}
                <button className="secondary compact" onClick={() => toggle(person)}>
                  {person.is_active ? "Deactivate" : "Activate"}
                </button>
              </div>
            ])}
          />
        </Panel>
      </div>

      {historyData && isLearner && (
        <Modal
          title={`Batch Transfer History — ${historyData.learner?.full_name}`}
          onClose={() => setHistoryData(null)}
          wide
        >
          <Table
            columns={["Batch", "Course", "Assigned from", "Assigned to", "Status"]}
            rows={(historyData.assignments || []).map((row) => [
              row.batch_name,
              row.course_name,
              row.assigned_from,
              row.assigned_to || "Current",
              <StatusBadge key={row.assignment_id} value={row.status} />
            ])}
          />
        </Modal>
      )}

      {editingForm && (
        <Modal title={`Edit ${kind}`} onClose={() => { setEditingId(null); setEditingForm(null); }}>
          <form onSubmit={updatePerson} className="form-grid">
            {Object.keys(editingForm).map((field) => (
              <label key={field}>
                {field.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                <input
                  type={field.includes("date") ? "date" : field === "email" ? "email" : "text"}
                  value={editingForm[field] || ""}
                  onChange={(e) => setEditingForm({ ...editingForm, [field]: e.target.value })}
                  required={field !== "mobile"}
                />
              </label>
            ))}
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

      {resetTarget && (
        <Modal title={`Reset Password — ${resetTarget.full_name}`} onClose={() => setResetTarget(null)}>
          <form onSubmit={submitPasswordReset} className="stack">
            <dl className="details compact-details">
              <dt>Account email</dt><dd>{resetTarget.email}</dd>
            </dl>
            <label>
              <span>Temporary password</span>
              <input
                type="password"
                minLength={8}
                placeholder="Minimum 8 characters"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                required
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>
                {submitting ? "Updating..." : "Set new password"}
              </button>
              <button type="button" className="secondary" onClick={() => setResetTarget(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
