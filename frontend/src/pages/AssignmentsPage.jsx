import { useEffect, useState } from "react";
import { api } from "../api";
import { AlertBanner, ConfirmModal, PageHeading, Panel } from "../components/Ui";

export function AssignmentsPage() {
  const [batches, setBatches] = useState([]);
  const [learners, setLearners] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [trainerForm, setTrainerForm] = useState({ trainer_id: "", batch_id: "", assigned_from: "" });
  const [learnerForm, setLearnerForm] = useState({ learner_id: "", batch_id: "", assigned_from: "" });
  const [transferForm, setTransferForm] = useState({ learner_id: "", new_batch_id: "", assigned_from: "" });
  const [unassignForm, setUnassignForm] = useState({ trainer_id: "", batch_id: "", assigned_to: "" });
  const [confirmUnassign, setConfirmUnassign] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadAll = () => {
    Promise.all([api("/batches"), api("/learners"), api("/trainers")])
      .then(([batchData, learnerData, trainerData]) => {
        setBatches(batchData.batches || []);
        setLearners(learnerData.learners || []);
        setTrainers(trainerData.trainers || []);
      })
      .catch((err) => setFeedback({ type: "error", text: err.message }));
  };

  useEffect(() => {
    Promise.all([api("/batches"), api("/learners"), api("/trainers")])
      .then(([batchData, learnerData, trainerData]) => {
        setBatches(batchData.batches || []);
        setLearners(learnerData.learners || []);
        setTrainers(trainerData.trainers || []);
      })
      .catch((err) => setFeedback({ type: "error", text: err.message }));
  }, []);

  const assignTrainer = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/trainers/assign-batch", {
        method: "POST",
        body: JSON.stringify({
          ...trainerForm,
          trainer_id: Number(trainerForm.trainer_id),
          batch_id: Number(trainerForm.batch_id)
        })
      });
      setFeedback({ type: "success", text: "Trainer assigned successfully" });
      setTrainerForm({ trainer_id: "", batch_id: "", assigned_from: "" });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const assignLearner = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/learners/assign-batch", {
        method: "POST",
        body: JSON.stringify({
          ...learnerForm,
          learner_id: Number(learnerForm.learner_id),
          batch_id: Number(learnerForm.batch_id)
        })
      });
      setFeedback({ type: "success", text: "Learner assigned successfully" });
      setLearnerForm({ learner_id: "", batch_id: "", assigned_from: "" });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const transferLearner = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/learners/transfer-batch", {
        method: "POST",
        body: JSON.stringify({
          ...transferForm,
          learner_id: Number(transferForm.learner_id),
          new_batch_id: Number(transferForm.new_batch_id)
        })
      });
      setFeedback({ type: "success", text: "Learner transferred successfully" });
      setTransferForm({ learner_id: "", new_batch_id: "", assigned_from: "" });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const requestUnassign = (event) => {
    event.preventDefault();
    setConfirmUnassign(true);
  };

  const executeUnassignTrainer = async () => {
    setSubmitting(true);
    try {
      await api("/trainers/unassign-batch", {
        method: "POST",
        body: JSON.stringify({
          ...unassignForm,
          trainer_id: Number(unassignForm.trainer_id),
          batch_id: Number(unassignForm.batch_id)
        })
      });
      setFeedback({ type: "success", text: "Trainer unassigned successfully" });
      setUnassignForm({ trainer_id: "", batch_id: "", assigned_to: "" });
      setConfirmUnassign(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
      setConfirmUnassign(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <PageHeading title="Batch Assignments" subtitle="Assign trainers and learners, or transfer learners while preserving history" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <div className="two-column equal-columns">
        <Panel title="Assign trainer to batch">
          <form onSubmit={assignTrainer} className="form-grid">
            <label>Trainer
              <select value={trainerForm.trainer_id} onChange={(e) => setTrainerForm({ ...trainerForm, trainer_id: e.target.value })} required>
                <option value="">Select trainer</option>
                {trainers.filter((t) => t.is_active).map((trainer) => (
                  <option value={trainer.trainer_id} key={trainer.trainer_id}>{trainer.full_name}</option>
                ))}
              </select>
            </label>
            <label>Batch
              <select value={trainerForm.batch_id} onChange={(e) => setTrainerForm({ ...trainerForm, batch_id: e.target.value })} required>
                <option value="">Select batch</option>
                {batches.filter((batch) => batch.status === "Active").map((batch) => (
                  <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
                ))}
              </select>
            </label>
            <label>Assignment date
              <input type="date" value={trainerForm.assigned_from} onChange={(e) => setTrainerForm({ ...trainerForm, assigned_from: e.target.value })} required />
            </label>
            <div className="form-actions"><button className="primary" disabled={submitting}>Assign trainer</button></div>
          </form>
        </Panel>
        <Panel title="Assign learner to batch">
          <form onSubmit={assignLearner} className="form-grid">
            <label>Learner
              <select value={learnerForm.learner_id} onChange={(e) => setLearnerForm({ ...learnerForm, learner_id: e.target.value })} required>
                <option value="">Select learner</option>
                {learners.filter((l) => l.is_active && !l.batch_id).map((learner) => (
                  <option value={learner.learner_id} key={learner.learner_id}>{learner.full_name}</option>
                ))}
              </select>
            </label>
            <label>Batch
              <select value={learnerForm.batch_id} onChange={(e) => setLearnerForm({ ...learnerForm, batch_id: e.target.value })} required>
                <option value="">Select batch</option>
                {batches.filter((batch) => batch.status === "Active").map((batch) => (
                  <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
                ))}
              </select>
            </label>
            <label>Assignment date
              <input type="date" value={learnerForm.assigned_from} onChange={(e) => setLearnerForm({ ...learnerForm, assigned_from: e.target.value })} required />
            </label>
            <div className="form-actions"><button className="primary" disabled={submitting}>Assign learner</button></div>
          </form>
        </Panel>
        <Panel title="Transfer learner">
          <form onSubmit={transferLearner} className="form-grid">
            <label>Learner
              <select value={transferForm.learner_id} onChange={(e) => setTransferForm({ ...transferForm, learner_id: e.target.value })} required>
                <option value="">Select learner</option>
                {learners.filter((l) => l.batch_id).map((learner) => (
                  <option value={learner.learner_id} key={learner.learner_id}>
                    {learner.full_name} ({learner.batch_name})
                  </option>
                ))}
              </select>
            </label>
            <label>New batch
              <select value={transferForm.new_batch_id} onChange={(e) => setTransferForm({ ...transferForm, new_batch_id: e.target.value })} required>
                <option value="">Select batch</option>
                {batches.filter((batch) => batch.status === "Active").map((batch) => (
                  <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
                ))}
              </select>
            </label>
            <label>Transfer date
              <input type="date" value={transferForm.assigned_from} onChange={(e) => setTransferForm({ ...transferForm, assigned_from: e.target.value })} required />
            </label>
            <div className="form-actions"><button className="primary" disabled={submitting}>Transfer learner</button></div>
          </form>
        </Panel>
        <Panel title="Unassign trainer">
          <form onSubmit={requestUnassign} className="form-grid">
            <label>Trainer
              <select value={unassignForm.trainer_id} onChange={(e) => setUnassignForm({ ...unassignForm, trainer_id: e.target.value })} required>
                <option value="">Select trainer</option>
                {trainers.map((trainer) => (
                  <option value={trainer.trainer_id} key={trainer.trainer_id}>{trainer.full_name}</option>
                ))}
              </select>
            </label>
            <label>Batch
              <select value={unassignForm.batch_id} onChange={(e) => setUnassignForm({ ...unassignForm, batch_id: e.target.value })} required>
                <option value="">Select batch</option>
                {batches.map((batch) => (
                  <option value={batch.batch_id} key={batch.batch_id}>{batch.batch_name}</option>
                ))}
              </select>
            </label>
            <label>End date
              <input type="date" value={unassignForm.assigned_to} onChange={(e) => setUnassignForm({ ...unassignForm, assigned_to: e.target.value })} required />
            </label>
            <div className="form-actions"><button className="danger" disabled={submitting}>Unassign trainer</button></div>
          </form>
        </Panel>
      </div>

      {confirmUnassign && (
        <ConfirmModal
          title="Unassign Trainer"
          message="End this trainer's active batch assignment on the selected date?"
          confirmLabel="Unassign trainer"
          busy={submitting}
          onConfirm={executeUnassignTrainer}
          onClose={() => setConfirmUnassign(false)}
        />
      )}
    </section>
  );
}
