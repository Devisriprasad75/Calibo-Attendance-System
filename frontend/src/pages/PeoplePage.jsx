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
  const [importOpen, setImportOpen] = useState(false);
  const [batches, setBatches] = useState([]);
  const [importFile, setImportFile] = useState(null);
  const [importBatchId, setImportBatchId] = useState("");
  const [importDefaultPassword, setImportDefaultPassword] = useState("");
  const [importPreviewCount, setImportPreviewCount] = useState(null);
  const [importErrors, setImportErrors] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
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

  const openImportModal = async () => {
    setImportFile(null);
    setImportBatchId("");
    setImportDefaultPassword("");
    setImportPreviewCount(null);
    setImportErrors([]);
    setImportOpen(true);
    try {
      const data = await api("/batches");
      setBatches((data.batches || []).filter((b) => b.status === "Active"));
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const handleCsvFileChange = async (event) => {
    const file = event.target.files?.[0] || null;
    setImportFile(file);
    setImportErrors([]);
    if (!file) {
      setImportPreviewCount(null);
      return;
    }
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
    setImportPreviewCount(Math.max(0, lines.length - 1));
  };

  const downloadSampleCsv = () => {
    const sampleBatch = batches[0]?.batch_name || "AI Academy Batch-1";
    const content = [
      "full_name,email,mobile,joining_date,password,batch_name",
      `Aarav Mehta,aarav.mehta@calibo.com,9876543210,2026-12-24,Learner@123,${sampleBatch}`,
      "Neha Verma,neha.verma@calibo.com,9876543211,2026-12-24,Learner@123,"
    ].join("\n");
    const blob = new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = "sample-learners.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const submitBulkImport = async (event) => {
    event.preventDefault();
    if (!importFile) {
      setImportErrors([{ row: "-", email: "-", reason: "Please choose a .csv file first" }]);
      return;
    }
    setSubmitting(true);
    setImportErrors([]);
    try {
      const formData = new FormData();
      formData.append("file", importFile);
      if (importBatchId) formData.append("batch_id", importBatchId);
      if (importDefaultPassword) formData.append("default_password", importDefaultPassword);
      const data = await api("/learners/bulk-import", {
        method: "POST",
        body: formData
      });
      setImportOpen(false);
      setFeedback({ type: "success", text: data.message });
      notify("success", data.message);
      load();
    } catch (err) {
      const rowErrors = err.data?.errors;
      if (Array.isArray(rowErrors) && rowErrors.length > 0) {
        setImportErrors(rowErrors);
      } else {
        setImportErrors([{ row: "-", email: "-", reason: err.message }]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPeople = people.filter((person) =>
    `${person.full_name} ${person.email} ${person.batch_name || ""} ${person.assigned_batches || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredIds = isLearner ? filteredPeople.map((p) => p.learner_id) : [];
  const visibleSelectedIds = isLearner ? selectedIds.filter((id) => filteredIds.includes(id)) : [];
  const allFilteredSelected =
    isLearner && filteredIds.length > 0 && filteredIds.every((id) => visibleSelectedIds.includes(id));

  const toggleSelectOne = (learnerId) => {
    setSelectedIds((prev) =>
      prev.includes(learnerId) ? prev.filter((id) => id !== learnerId) : [...prev, learnerId]
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...filteredIds])]);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      let data;
      if (deleteTarget.mode === "bulk") {
        data = await api("/learners/bulk-delete", {
          method: "POST",
          body: JSON.stringify({ learner_ids: deleteTarget.ids })
        });
        setSelectedIds((prev) => prev.filter((id) => !deleteTarget.ids.includes(id)));
      } else {
        data = await api(`/learners/${deleteTarget.learner.learner_id}`, {
          method: "DELETE"
        });
        setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.learner.learner_id));
      }
      setDeleteTarget(null);
      setFeedback({ type: "success", text: data.message });
      notify("success", data.message);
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
      <PageHeading
        title={isLearner ? "Learner Management" : "Trainer Management"}
        subtitle={`Register and maintain ${kind} accounts`}
        action={
          isLearner ? (
            <button type="button" className="secondary" onClick={openImportModal}>
              Bulk import CSV
            </button>
          ) : null
        }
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
            <div className="panel-action-row">
              {isLearner && visibleSelectedIds.length > 0 && (
                <button
                  type="button"
                  className="danger compact"
                  onClick={() => setDeleteTarget({ mode: "bulk", ids: visibleSelectedIds })}
                >
                  Delete selected ({visibleSelectedIds.length})
                </button>
              )}
              <input
                className="search-input"
                type="search"
                placeholder={`Search ${kind}s...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          }
        >
          <Table
            loading={loading}
            showRowNumbers
            columns={
              isLearner
                ? [
                    <input
                      key="select-all"
                      type="checkbox"
                      className="row-checkbox"
                      aria-label="Select all matching learners"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                    />,
                    "ID",
                    "Name",
                    "Email",
                    "Mobile",
                    "Batch",
                    "Course",
                    "Joined",
                    "Status",
                    "Actions"
                  ]
                : ["ID", "Name", "Email", "Mobile", "Assigned batches", "Status", "Actions"]
            }
            rows={filteredPeople.map((person) => [
              ...(isLearner
                ? [
                    <input
                      key={`chk-${person.learner_id}`}
                      type="checkbox"
                      className="row-checkbox"
                      aria-label={`Select ${person.full_name}`}
                      checked={visibleSelectedIds.includes(person.learner_id)}
                      onChange={() => toggleSelectOne(person.learner_id)}
                    />
                  ]
                : []),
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
                {isLearner && (
                  <button
                    className="danger compact"
                    onClick={() => setDeleteTarget({ mode: "single", learner: person })}
                  >
                    Delete
                  </button>
                )}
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
      {importOpen && isLearner && (
        <Modal title="Bulk Import Learners (CSV)" onClose={() => setImportOpen(false)} wide>
          <form onSubmit={submitBulkImport} className="stack">
            <div className="csv-guide">
              <div>
                <strong>Expected CSV columns:</strong>{" "}
                <code>full_name, email, mobile, joining_date</code> (YYYY-MM-DD), plus optional{" "}
                <code>password</code> and <code>batch_name</code>.
              </div>
              <button type="button" className="secondary compact" onClick={downloadSampleCsv}>
                Download sample CSV
              </button>
            </div>

            <div className="form-grid">
              <label>
                Assign to active batch (optional)
                <select value={importBatchId} onChange={(e) => setImportBatchId(e.target.value)}>
                  <option value="">None / Use batch_name column in CSV</option>
                  {batches.map((b) => (
                    <option key={b.batch_id} value={b.batch_id}>
                      {b.batch_name} ({b.course_name})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Default password (optional, min 8 chars)
                <input
                  type="password"
                  minLength={8}
                  placeholder="Used if CSV password cell is empty"
                  value={importDefaultPassword}
                  onChange={(e) => setImportDefaultPassword(e.target.value)}
                />
              </label>
            </div>

            <label>
              Select .csv file
              <input type="file" accept=".csv,text/csv" onChange={handleCsvFileChange} required />
            </label>

            {importPreviewCount !== null && (
              <p className="muted-note">
                Detected <strong>{importPreviewCount}</strong> data row(s) in{" "}
                <code>{importFile?.name}</code>.
              </p>
            )}

            {importErrors.length > 0 && (
              <div className="import-errors" role="alert">
                <strong>Please fix {importErrors.length} error(s) before importing:</strong>
                <ul>
                  {importErrors.slice(0, 12).map((item, idx) => (
                    <li key={`${item.row}-${idx}`}>
                      Row {item.row}
                      {item.email && item.email !== "-" ? ` (${item.email})` : ""}: {item.reason}
                    </li>
                  ))}
                </ul>
                {importErrors.length > 12 && (
                  <p className="muted-note">...and {importErrors.length - 12} more error(s).</p>
                )}
              </div>
            )}

            <div className="form-actions">
              <button className="primary" disabled={submitting || !importFile}>
                {submitting ? "Importing..." : "Import learners"}
              </button>
              <button type="button" className="secondary" onClick={() => setImportOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
      {deleteTarget && isLearner && (
        <Modal
          title={
            deleteTarget.mode === "bulk"
              ? `Remove ${deleteTarget.ids.length} Selected Learner(s)`
              : `Remove Learner — ${deleteTarget.learner?.full_name}`
          }
          onClose={() => setDeleteTarget(null)}
        >
          <div className="stack">
            <p className="muted-note">
              {deleteTarget.mode === "bulk"
                ? `This permanently deletes ${deleteTarget.ids.length} selected learner account(s), including their login credentials, batch assignments, attendance records, and leave history.`
                : `This permanently deletes ${deleteTarget.learner?.full_name} (${deleteTarget.learner?.email}), including their login credentials, batch assignments, attendance records, and leave history.`}
            </p>
            <div className="form-actions">
              <button type="button" className="danger" disabled={submitting} onClick={confirmDelete}>
                {submitting ? "Removing..." : "Yes, remove permanently"}
              </button>
              <button type="button" className="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
