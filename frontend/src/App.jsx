import { useEffect, useState } from "react";
import "./App.css";
import { api } from "./api";
import { NavIcon, ToastContainer } from "./components/Ui";
import { BrandLogo } from "./components/BrandLogo";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { BatchesPage } from "./pages/BatchesPage";
import { PeoplePage } from "./pages/PeoplePage";
import { AssignmentsPage } from "./pages/AssignmentsPage";
import { AttendancePage } from "./pages/AttendancePage";
import { AssignedBatchesPage } from "./pages/AssignedBatchesPage";
import { LeavesPage } from "./pages/LeavesPage";
import { HolidaysPage } from "./pages/HolidaysPage";
import { ReportsPage } from "./pages/ReportsPage";
import { NotificationsPage, ProfilePage, SettingsPage } from "./pages/AccountPages";

const NAV_BY_ROLE = {
  admin: [
    { heading: "Overview", items: [["dashboard", "Dashboard"]] },
    {
      heading: "Academy Setup",
      items: [
        ["batches", "Batches"],
        ["learners", "Learners"],
        ["trainers", "Trainers"],
        ["assignments", "Assignments"],
        ["holidays", "Holidays"]
      ]
    },
    {
      heading: "Operations",
      items: [
        ["attendance", "Attendance"],
        ["leaves", "Leave requests"],
        ["reports", "Reports"]
      ]
    },
    {
      heading: "System",
      items: [
        ["notifications", "Notifications"],
        ["settings", "Settings"],
        ["profile", "Profile"]
      ]
    }
  ],
  trainer: [
    { heading: "Overview", items: [["dashboard", "Dashboard"], ["assigned-batches", "My Assigned Batches"]] },
    { heading: "Operations", items: [["attendance", "Attendance"], ["leaves", "Leave requests"], ["reports", "Reports"]] },
    { heading: "Account", items: [["notifications", "Notifications"], ["profile", "Profile"]] }
  ],
  learner: [
    { heading: "Overview", items: [["dashboard", "Dashboard"], ["attendance", "My attendance"]] },
    { heading: "Requests & Reports", items: [["leaves", "My leave"], ["reports", "My reports"]] },
    { heading: "Account", items: [["notifications", "Notifications"], ["profile", "Profile"]] }
  ]
};

function readHashPage() {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  return raw || "dashboard";
}

function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("user") || "null"));
  const [page, setPage] = useState(readHashPage);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sessionNotice, setSessionNotice] = useState("");

  useEffect(() => {
    const onHashChange = () => setPage(readHashPage());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onUnauthorized = (event) => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setUnreadCount(0);
      setPage("dashboard");
      window.location.hash = "#/dashboard";
      setMobileMenuOpen(false);
      setSessionNotice(event.detail || "Your session expired. Please sign in again.");
      setUser(null);
    };
    window.addEventListener("calibo:unauthorized", onUnauthorized);
    return () => window.removeEventListener("calibo:unauthorized", onUnauthorized);
  }, []);

  useEffect(() => {
    if (!user) return;
    api("/leaves/notifications")
      .then((data) => setUnreadCount((data.notifications || []).filter((item) => !item.is_read).length))
      .catch(() => {});
  }, [user, page]);

  const handleLogin = (loggedInUser) => {
    setSessionNotice("");
    setPage("dashboard");
    window.location.hash = "#/dashboard";
    setMobileMenuOpen(false);
    setUser(loggedInUser);
  };

  if (!user) return <LoginPage onLogin={handleLogin} initialNotice={sessionNotice} />;

  const navGroups = NAV_BY_ROLE[user.role] || [];
  const allNavItems = navGroups.flatMap((group) => group.items);
  const activePage = allNavItems.some(([key]) => key === page) ? page : "dashboard";
  const activeLabel = allNavItems.find(([key]) => key === activePage)?.[1] || "Dashboard";

  const navigate = (nextPage) => {
    setPage(nextPage);
    window.location.hash = `#/${nextPage}`;
    setMobileMenuOpen(false);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUnreadCount(0);
    setPage("dashboard");
    window.location.hash = "#/dashboard";
    setMobileMenuOpen(false);
    setSessionNotice("");
    setUser(null);
  };

  let content;
  if (activePage === "dashboard") content = <DashboardPage role={user.role} onNavigate={navigate} />;
  else if (activePage === "batches") content = <BatchesPage />;
  else if (activePage === "learners") content = <PeoplePage key="learner" kind="learner" />;
  else if (activePage === "trainers") content = <PeoplePage key="trainer" kind="trainer" />;
  else if (activePage === "assignments") content = <AssignmentsPage />;
  else if (activePage === "assigned-batches") content = <AssignedBatchesPage />;
  else if (activePage === "attendance") content = <AttendancePage role={user.role} />;
  else if (activePage === "leaves") content = <LeavesPage role={user.role} />;
  else if (activePage === "holidays") content = <HolidaysPage />;
  else if (activePage === "reports") content = <ReportsPage role={user.role} />;
  else if (activePage === "notifications") content = <NotificationsPage onChange={setUnreadCount} />;
  else if (activePage === "settings") content = <SettingsPage />;
  else content = <ProfilePage />;

  const initials = (user.email || "U").slice(0, 2).toUpperCase();

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
      )}
      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <BrandLogo className="brand-mark small" />
          <div className="sidebar-brand-text">
            <strong>Calibo AI Academy</strong>
            <span>Attendance Portal</span>
          </div>
          <button
            type="button"
            className="mobile-sidebar-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            ×
          </button>
        </div>
        <nav>
          {navGroups.map((group) => (
            <div className="nav-group" key={group.heading}>
              <span className="nav-group-label">{group.heading}</span>
              {group.items.map(([key, label]) => (
                <button
                  className={activePage === key ? "active" : ""}
                  key={key}
                  onClick={() => navigate(key)}
                >
                  <span className="nav-item-main">
                    <NavIcon name={key} />
                    <span>{label}</span>
                  </span>
                  {key === "notifications" && unreadCount > 0 && (
                    <span className="nav-badge">{unreadCount}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <button className="logout" onClick={logout}>Sign out</button>
      </aside>
      <main className="main-content">
        <header className="portal-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label="Toggle navigation menu"
            >
              <NavIcon name="menu" />
            </button>
            <div className="topbar-breadcrumb">
              <span className="muted">Calibo Portal</span>
              <span className="crumb-sep">/</span>
              <strong>{activeLabel}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="topbar-bell"
              onClick={() => navigate("notifications")}
              title="Notifications"
            >
              <NavIcon name="notifications" />
              {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
            </button>
            <button type="button" className="portal-user" onClick={() => navigate("profile")}>
              <span className="user-avatar">{initials}</span>
              <span className="user-meta">
                <strong>{user.email}</strong>
                <small>{user.role}</small>
              </span>
            </button>
          </div>
        </header>
        {content}
      </main>
      <ToastContainer />
    </div>
  );
}

export default App;
