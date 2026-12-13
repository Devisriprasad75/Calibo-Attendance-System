import { useEffect, useState } from "react";
import { api, formatDate } from "../api";
import { AlertBanner, PageHeading, Panel, StatusBadge, Table } from "../components/Ui";

export function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    api("/auth/profile")
      .then((data) => setProfile(data.profile))
      .catch((err) => setFeedback({ type: "error", text: err.message }));
  }, []);

  const change = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/auth/change-password", {
        method: "PUT",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
      });
      setFeedback({ type: "success", text: "Password changed successfully" });
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <PageHeading title="My Profile" subtitle="Account information and password security" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <div className="two-column equal-columns">
        <Panel title="Account details">
          <dl className="details">
            <dt>Name</dt><dd>{profile?.full_name || "Administrator"}</dd>
            <dt>Email</dt><dd>{profile?.email || "-"}</dd>
            <dt>Role</dt><dd><StatusBadge value={profile?.role || "-"} /></dd>
            <dt>Mobile</dt><dd>{profile?.mobile || "-"}</dd>
            {profile?.role === "learner" && (
              <>
                <dt>Learner ID</dt><dd>#{profile?.learner_id || "-"}</dd>
                <dt>Batch</dt><dd>{profile?.batch_name || "Unassigned"}</dd>
                <dt>Course</dt><dd>{profile?.course_name || "-"}</dd>
                <dt>Joining date</dt><dd>{formatDate(profile?.joining_date)}</dd>
              </>
            )}
            {profile?.role === "trainer" && (
              <>
                <dt>Trainer ID</dt><dd>#{profile?.trainer_id || "-"}</dd>
                <dt>Assigned batches</dt><dd>{profile?.assigned_batches || "Unassigned"}</dd>
              </>
            )}
          </dl>
        </Panel>
        <Panel title="Change password">
          <form onSubmit={change} className="stack">
            <label>
              <span>Current password</span>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </label>
            <label>
              <span>New password</span>
              <input type="password" value={newPassword} minLength={8} onChange={(e) => setNewPassword(e.target.value)} required />
            </label>
            <div>
              <button className="primary" disabled={submitting}>
                {submitting ? "Updating..." : "Change password"}
              </button>
            </div>
          </form>
        </Panel>
      </div>
    </section>
  );
}

export function NotificationsPage({ onChange }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const load = () => {
    setLoading(true);
    api("/leaves/notifications")
      .then((data) => {
        const list = data.notifications || [];
        setNotifications(list);
        if (onChange) onChange(list.filter((item) => !item.is_read).length);
      })
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api("/leaves/notifications")
      .then((data) => {
        const list = data.notifications || [];
        setNotifications(list);
        if (onChange) onChange(list.filter((item) => !item.is_read).length);
      })
      .catch((err) => setFeedback({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }, [onChange]);

  const markRead = async (notificationId) => {
    try {
      await api(`/leaves/notifications/${notificationId}/read`, { method: "PATCH" });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const markAllRead = async () => {
    try {
      await api("/leaves/notifications/read-all", { method: "PATCH" });
      setFeedback({ type: "success", text: "All notifications marked as read" });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  return (
    <section>
      <PageHeading title="Notifications" subtitle="Leave decisions, requests, and account updates" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <Panel
        title="All notifications"
        action={
          notifications.some((item) => !item.is_read) && (
            <button className="secondary compact" onClick={markAllRead}>Mark all read</button>
          )
        }
      >
        <Table
          loading={loading}
          columns={["Date", "Message", "Status", "Action"]}
          rows={notifications.map((notification) => [
            formatDate(notification.created_at),
            notification.message,
            <StatusBadge key={`n-${notification.notification_id}`} value={notification.is_read ? "Read" : "Pending"} />,
            notification.is_read ? (
              "-"
            ) : (
              <button
                className="secondary compact"
                key={notification.notification_id}
                onClick={() => markRead(notification.notification_id)}
              >
                Mark read
              </button>
            )
          ])}
        />
      </Panel>
    </section>
  );
}

export function SettingsPage() {
  const [settings, setSettings] = useState({
    trainer_leave_approval_enabled: true,
    allow_past_leave_applications: true,
    attendance_correction_window_days: 7
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    api("/settings")
      .then((data) => setSettings((current) => ({ ...current, ...data.settings })))
      .catch((err) => setFeedback({ type: "error", text: err.message }));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api("/settings", { method: "PUT", body: JSON.stringify(settings) });
      setFeedback({ type: "success", text: "Academy settings saved" });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <PageHeading title="Academy Settings" subtitle="Configure leave approval authority and attendance correction policies" />
      <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <Panel title="Leave & attendance policies">
        <form onSubmit={save} className="stack">
          <label className="setting-option">
            <input
              type="checkbox"
              checked={settings.trainer_leave_approval_enabled}
              onChange={(e) => setSettings({ ...settings, trainer_leave_approval_enabled: e.target.checked })}
            />
            Allow assigned trainers to approve or reject leave requests
          </label>
          <label className="setting-option">
            <input
              type="checkbox"
              checked={settings.allow_past_leave_applications}
              onChange={(e) => setSettings({ ...settings, allow_past_leave_applications: e.target.checked })}
            />
            Allow learners to apply for leave on past dates
          </label>
          <label className="narrow-field">
            <span>Attendance correction window (days)</span>
            <input
              type="number"
              min="0"
              max="365"
              value={settings.attendance_correction_window_days}
              onChange={(e) => setSettings({ ...settings, attendance_correction_window_days: Number(e.target.value) })}
              required
            />
          </label>
          <div>
            <button className="primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save settings"}
            </button>
          </div>
        </form>
      </Panel>
    </section>
  );
}
