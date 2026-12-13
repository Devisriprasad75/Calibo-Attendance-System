import { useEffect, useState } from "react";
import { api, downloadAuthorizedFile, formatDate, formatDateTime } from "../api";
import { AlertBanner, ConfirmModal, Modal, PageHeading, Panel, StatusBadge, Table } from "../components/Ui";

export function LeavesPage({ role }) {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [decisionRemarks, setDecisionRemarks] = useState("");
  const [form, setForm] = useState({ leave_type: "Full Day", from_date: "", to_date: "", reason: "" });
  const [filters, setFilters] = useState({ status: "", batch_id: "", learner_id: "", from_date: "", to_date: "" });
  const [batches, setBatches] = useState([]);
  const [learnerOptions, setLearnerOptions] = useState([]);
  const [trainerCanApprove, setTrainerCanApprove] = useState(true);
  const [document, setDocument] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [feedback, setFeedback] = useState(null);

  const load = () => {
    setLoading(true);
    if (role === "learner") {
      return api("/leaves/mine")
        .then((data) => setLeaves(data.leaves || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }))
        .finally(() => setLoading(false));
    }
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.batch_id) params.set("batch_id", filters.batch_id);
    if (filters.learner_id) params.set("learner_id", filters.learner_id);
    if (filters.from_date) params.set("from_date", filters.from_date);
    if (filters.to_date) params.set("to_date", filters.to_date);
    return api(`/leaves?${params.toString()}`)
      .then((data) => setLeaves(data.leaves || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (role === "learner") {
      api("/leaves/mine")
        .then((data) => setLeaves(data.leaves || []))
        .catch((err) => setFeedback({ type: "error", text: err.message }))
        .finally(() => setLoading(false));
      return;
    }

    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.batch_id) params.set("batch_id", filters.batch_id);
    if (filters.learner_id) params.set("learner_id", filters.learner_id);
    if (filters.from_date) params.set("from_date", filters.from_date);
    if (filters.to_date) params.set("to_date", filters.to_date);
    api(`/leaves?${params.toString()}`)
      .then((data) => setLeaves(data.leaves || []))
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, [role, filters.status, filters.batch_id, filters.learner_id, filters.from_date, filters.to_date]);

  useEffect(() => {
    if (role === "learner") return;
    api("/attendance/batches?include_all=1")
      .then((data) => setBatches(data.batches || []))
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
      api("/settings/leave-approval")
        .then((data) => setTrainerCanApprove(data.trainer_leave_approval_enabled))
        .catch((err) => setFeedback({ type: "error", text: err.message }));
    }
  }, [role]);

  const apply = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => formData.append(key, value));
      if (document) formData.append("document", document);
      await api("/leaves", { method: "POST", body: formData });
      setFeedback({ type: "success", text: "Leave application submitted" });
      setForm({ leave_type: "Full Day", from_date: "", to_date: "", reason: "" });
      setDocument(null);
      setFileInputKey((k) => k + 1);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const decide = async (leave, decision) => {
    setSubmitting(true);
    try {
      await api(`/leaves/${leave.leave_id}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision, remarks: decisionRemarks })
      });
      setFeedback({ type: "success", text: `Leave ${decision.toLowerCase()} successfully` });
      setSelectedLeave(null);
      setDecisionRemarks("");
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const executeCancel = async () => {
    if (!cancelTarget) return;
    setSubmitting(true);
    try {
      await api(`/leaves/${cancelTarget.leave_id}/cancel`, { method: "PATCH" });
      setFeedback({ type: "success", text: "Leave application cancelled" });
      setCancelTarget(null);
      setSelectedLeave(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
      setCancelTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const downloadDocument = async (leave) => {
    try {
      await downloadAuthorizedFile(`/leaves/${leave.leave_id}/document`, "leave-document");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <section>
      <PageHeading
        title="Leave Management"
        subtitle={role === "learner" ? "Apply for leave and track approval decisions" : "Review and decide learner leave applications"}
      />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      {role === "learner" && (
        <Panel title="Apply for leave">
          <form onSubmit={apply} className="form-grid">
            <label>
              Leave type
              <select
                value={form.leave_type}
                onChange={(e) => {
                  const leaveType = e.target.value;
                  setForm((current) => ({
                    ...current,
                    leave_type: leaveType,
                    to_date: leaveType === "Half Day" && current.from_date ? current.from_date : current.to_date
                  }));
                }}
              >
                <option>Full Day</option>
                <option>Half Day</option>
              </select>
            </label>
            <label>
              From date
              <input
                type="date"
                value={form.from_date}
                onChange={(e) => {
                  const fromDate = e.target.value;
                  setForm((current) => ({
                    ...current,
                    from_date: fromDate,
                    to_date: current.leave_type === "Half Day" ? fromDate : current.to_date
                  }));
                }}
                required
              />
            </label>
            <label>
              To date
              <input
                type="date"
                value={form.to_date}
                disabled={form.leave_type === "Half Day"}
                onChange={(e) => setForm({ ...form, to_date: e.target.value })}
                required
              />
            </label>
            <label>
              Supporting document (optional)
              <input
                key={fileInputKey}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={(e) => setDocument(e.target.files?.[0] || null)}
              />
            </label>
            <label className="span-full">
              Reason
              <textarea
                value={form.reason}
                placeholder="Explain the reason for your leave..."
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                required
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit application"}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <Panel title={role === "learner" ? "My leave applications" : "Leave requests"}>
        {role !== "learner" && (
          <div className="toolbar">
            <label>
              Status
              <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                <option value="">All statuses</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
                <option>Cancelled</option>
              </select>
            </label>
            <label>
              Batch
              <select value={filters.batch_id} onChange={(e) => setFilters({ ...filters, batch_id: e.target.value })}>
                <option value="">All batches</option>
                {batches.map((batch) => (
                  <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
                ))}
              </select>
            </label>
            <label>
              Learner
              <select value={filters.learner_id} onChange={(e) => setFilters({ ...filters, learner_id: e.target.value })}>
                <option value="">All learners</option>
                {learnerOptions.map((learner) => (
                  <option value={learner.learner_id} key={learner.learner_id}>{learner.full_name}</option>
                ))}
              </select>
            </label>
            <label>From<input type="date" value={filters.from_date} onChange={(e) => setFilters({ ...filters, from_date: e.target.value })} /></label>
            <label>To<input type="date" value={filters.to_date} onChange={(e) => setFilters({ ...filters, to_date: e.target.value })} /></label>
            {hasFilters && (
              <button
                type="button"
                className="secondary"
                onClick={() => setFilters({ status: "", batch_id: "", learner_id: "", from_date: "", to_date: "" })}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
        <Table
          loading={loading}
          columns={
            role === "learner"
              ? ["Dates", "Type", "Reason", "Submitted", "Status", "Remarks", "Document", "Actions"]
              : ["Learner", "Dates", "Type", "Reason", "Submitted", "Status", "Remarks", "Document", "Actions"]
          }
          rows={leaves.map((leave) => {
            const commonCells = [
              `${formatDate(leave.from_date)} – ${formatDate(leave.to_date)}`,
              leave.leave_type,
              <span key={`rs-${leave.leave_id}`} className="truncate-cell" title={leave.reason}>{leave.reason || "-"}</span>,
              formatDate(leave.submission_date),
              <StatusBadge key={`st-${leave.leave_id}`} value={leave.status} />,
              <span key={`rm-${leave.leave_id}`} className="truncate-cell" title={leave.remarks || ""}>{leave.remarks || "-"}</span>,
              leave.supporting_document ? (
                <button className="secondary compact" key={`doc-${leave.leave_id}`} onClick={() => downloadDocument(leave)}>
                  Download
                </button>
              ) : (
                "-"
              ),
              <div className="action-group" key={leave.leave_id}>
                <button
                  className="secondary compact"
                  onClick={() => {
                    setSelectedLeave(leave);
                    setDecisionRemarks(leave.remarks || "");
                  }}
                >
                  {leave.status === "Pending" && role !== "learner" && (role === "admin" || trainerCanApprove)
                    ? "Review"
                    : "Details"}
                </button>
                {role === "learner" && leave.status === "Pending" && (
                  <button className="danger compact" onClick={() => setCancelTarget(leave)}>Cancel</button>
                )}
              </div>
            ];
            return role === "learner" ? commonCells : [<strong>{leave.full_name || "-"}</strong>, ...commonCells];
          })}
        />
      </Panel>

      {selectedLeave && (
        <Modal title={`Leave Application #${selectedLeave.leave_id}`} onClose={() => setSelectedLeave(null)}>
          <dl className="details compact-details">
            <dt>Learner</dt><dd>{selectedLeave.full_name || "-"}</dd>
            <dt>Batch</dt><dd>{selectedLeave.batch_name || "-"}</dd>
            <dt>Leave type</dt><dd>{selectedLeave.leave_type}</dd>
            <dt>Dates</dt><dd>{`${formatDate(selectedLeave.from_date)} to ${formatDate(selectedLeave.to_date)}`}</dd>
            <dt>Submitted</dt><dd>{formatDateTime(selectedLeave.submission_date)}</dd>
            <dt>Status</dt><dd><StatusBadge value={selectedLeave.status} /></dd>
            <dt>Reason</dt><dd>{selectedLeave.reason || "-"}</dd>
            <dt>Document</dt>
            <dd>
              {selectedLeave.supporting_document ? (
                <button className="secondary compact" onClick={() => downloadDocument(selectedLeave)}>
                  Download attachment
                </button>
              ) : (
                "None"
              )}
            </dd>
            {selectedLeave.status !== "Pending" && (
              <>
                <dt>Decision remarks</dt><dd>{selectedLeave.remarks || "-"}</dd>
              </>
            )}
          </dl>

          {selectedLeave.status === "Pending" && role !== "learner" && (
            role === "trainer" && !trainerCanApprove ? (
              <AlertBanner feedback={{ type: "info", text: "Trainer leave approval is disabled by the administrator." }} />
            ) : (
              <div className="stack modal-decision-box">
                <label>
                  <span>Decision remarks (optional)</span>
                  <input
                    value={decisionRemarks}
                    onChange={(e) => setDecisionRemarks(e.target.value)}
                    placeholder="Add approval or rejection notes..."
                  />
                </label>
                <div className="form-actions">
                  <button className="primary" disabled={submitting} onClick={() => decide(selectedLeave, "Approved")}>
                    Approve leave
                  </button>
                  <button className="danger" disabled={submitting} onClick={() => decide(selectedLeave, "Rejected")}>
                    Reject leave
                  </button>
                </div>
              </div>
            )
          )}
        </Modal>
      )}

      {cancelTarget && (
        <ConfirmModal
          title="Cancel Leave Application"
          message={`Cancel your pending leave request for ${formatDate(cancelTarget.from_date)} to ${formatDate(cancelTarget.to_date)}?`}
          confirmLabel="Cancel leave"
          busy={submitting}
          onConfirm={executeCancel}
          onClose={() => setCancelTarget(null)}
        />
      )}
    </section>
  );
}
