import { useEffect, useRef, useState } from "react";

const STATUS_VARIANTS = {
  active: "success",
  present: "success",
  approved: "success",
  read: "neutral",
  completed: "info",
  "on leave": "info",
  late: "warning",
  pending: "warning",
  "pending leave": "purple",
  inactive: "danger",
  absent: "danger",
  rejected: "danger",
  cancelled: "neutral"
};

export function StatusBadge({ value }) {
  const text = value || "-";
  const variant = STATUS_VARIANTS[String(text).toLowerCase()] || "neutral";
  return <span className={`badge badge-${variant}`}>{text}</span>;
}

export function AlertBanner({ feedback, onDismiss }) {
  if (!feedback) return null;
  const isObj = typeof feedback === "object";
  const text = isObj ? feedback.text : feedback;
  const type = isObj ? feedback.type : "info";
  if (!text) return null;
  return (
    <div className={`alert ${type}`} role="status">
      <span>{text}</span>
      {onDismiss && (
        <button type="button" className="alert-close" onClick={onDismiss} aria-label="Dismiss message">
          ×
        </button>
      )}
    </div>
  );
}

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const onToast = (event) => {
      const item = event.detail;
      setToasts((prev) => [...prev.slice(-3), item]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, 4200);
    };
    window.addEventListener("calibo:toast", onToast);
    return () => window.removeEventListener("calibo:toast", onToast);
  }, []);

  if (!toasts.length) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type || "info"}`}>
          <span>{toast.text}</span>
          <button
            type="button"
            className="alert-close"
            onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export function PageHeading({ title, subtitle, action }) {
  return (
    <header className="page-heading">
      <div>
        <p className="eyebrow">CALIBO AI ACADEMY</p>
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="page-heading-action">{action}</div>}
    </header>
  );
}

export function Card({ title, value, detail, tone = "indigo" }) {
  return (
    <article className={`stat-card tone-${tone}`}>
      <span>{title}</span>
      <strong>{value ?? 0}</strong>
      {detail && <small>{detail}</small>}
    </article>
  );
}

export function DashboardSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading dashboard">
      <div className="skeleton-heading skeleton-shimmer" />
      <div className="stats-grid">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div className="stat-card skeleton-card" key={idx}>
            <div className="skeleton-line short skeleton-shimmer" />
            <div className="skeleton-line tall skeleton-shimmer" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function ProgressBar({ value = 0, target = 75, label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const tone = pct >= target ? "success" : pct >= 60 ? "warning" : "danger";
  return (
    <div className="progress-block">
      <div className="progress-meta">
        <span>{label || "Attendance standing"}</span>
        <strong>{pct}% (Target: {target}%)</strong>
      </div>
      <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className={`progress-fill progress-${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function SegmentedStatus({ value, disabled, onChange }) {
  const options = ["Present", "Late", "Absent"];
  return (
    <div className="segmented-control" role="group" aria-label="Attendance status">
      {options.map((opt) => (
        <button
          type="button"
          key={opt}
          disabled={disabled}
          className={`seg-btn ${value === opt ? `active seg-${opt.toLowerCase()}` : ""}`}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export function Panel({ title, subtitle, action, children }) {
  return (
    <section className="panel">
      <header>
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
        {action && <div className="panel-action">{action}</div>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

function extractSortText(cell) {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "string" || typeof cell === "number") return cell;
  if (typeof cell === "object" && cell?.props) {
    if ("value" in cell.props) return cell.props.value ?? "";
    if ("children" in cell.props) return extractSortText(cell.props.children);
  }
  return "";
}

export function Table({
  columns,
  rows,
  empty = "No records found",
  loading = false,
  pageSize = 10,
  sortable = true,
  showRowNumbers = false
}) {
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(1);
  const rowNumberInsertIdx = columns.length > 0 && typeof columns[0] !== "string" ? 1 : 0;
  const totalCols = columns.length + (showRowNumbers ? 1 : 0);

  const toggleSort = (colIndex) => {
    if (!sortable) return;
    if (sortCol === colIndex) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(colIndex);
      setSortDir("asc");
    }
    setPage(1);
  };

  let displayRows = rows;
  if (sortable && sortCol !== null) {
    displayRows = [...rows].sort((a, b) => {
      const av = extractSortText(a[sortCol]);
      const bv = extractSortText(b[sortCol]);
      const an = Number(String(av).replace(/[#%]/g, ""));
      const bn = Number(String(bv).replace(/[#%]/g, ""));
      let cmp;
      if (av !== "" && bv !== "" && !Number.isNaN(an) && !Number.isNaN(bn)) {
        cmp = an - bn;
      } else {
        cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }

  const totalPages = Math.max(1, Math.ceil(displayRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedRows = displayRows.slice(startIdx, startIdx + pageSize);

  return (
    <div className="table-container">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {showRowNumbers && rowNumberInsertIdx === 0 && <th key="sno">S.No</th>}
              {columns.map((column, colIdx) => {
                const isAction = typeof column !== "string" || /^(action|actions)$/i.test(column);
                const canSort = sortable && !isAction;
                const colKey = typeof column === "string" ? column : `col-${colIdx}`;
                return (
                  <th key={colKey}>
                    {canSort ? (
                      <button
                        type="button"
                        className={`th-sort-btn ${sortCol === colIdx ? "active" : ""}`}
                        onClick={() => toggleSort(colIdx)}
                      >
                        <span>{column}</span>
                        <span className="sort-indicator">
                          {sortCol === colIdx ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}
                        </span>
                      </button>
                    ) : (
                      column
                    )}
                  </th>
                );
              }).reduce((acc, thEl, colIdx) => {
                acc.push(thEl);
                if (showRowNumbers && rowNumberInsertIdx === colIdx + 1) {
                  acc.push(<th key="sno">S.No</th>);
                }
                return acc;
              }, [])}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 4 }).map((_, rIdx) => (
                <tr key={`skel-${rIdx}`}>
                  {Array.from({ length: totalCols }).map((_u, cIdx) => (
                    <td key={`${rIdx}-${cIdx}`}>
                      <div className="skeleton-line skeleton-shimmer" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pagedRows.length ? (
              pagedRows.map((row, index) => (
                <tr key={startIdx + index}>
                  {showRowNumbers && rowNumberInsertIdx === 0 && (
                    <td key="sno-cell">{startIdx + index + 1}</td>
                  )}
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  )).reduce((acc, tdEl, cellIndex) => {
                    acc.push(tdEl);
                    if (showRowNumbers && rowNumberInsertIdx === cellIndex + 1) {
                      acc.push(<td key="sno-cell">{startIdx + index + 1}</td>);
                    }
                    return acc;
                  }, [])}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={totalCols} className="empty">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!loading && displayRows.length > pageSize && (
        <div className="table-pagination">
          <span className="muted">
            Showing {startIdx + 1}–{Math.min(startIdx + pageSize, displayRows.length)} of {displayRows.length}
          </span>
          <div className="action-group">
            <button
              type="button"
              className="secondary compact"
              disabled={safePage <= 1}
              onClick={() => setPage(safePage - 1)}
            >
              Prev
            </button>
            <span className="page-indicator">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              className="secondary compact"
              disabled={safePage >= totalPages}
              onClick={() => setPage(safePage + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  const cardRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const focusables = cardRef.current?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusables?.[0]?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key === "Tab" && focusables && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div
        ref={cardRef}
        className={`modal-card ${wide ? "modal-wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel = "Confirm", tone = "danger", onConfirm, onClose, busy = false }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="confirm-message">{message}</p>
      <div className="form-actions">
        <button type="button" className={tone} onClick={onConfirm} disabled={busy}>
          {busy ? "Please wait..." : confirmLabel}
        </button>
        <button type="button" className="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

export function NavIcon({ name }) {
  const paths = {
    dashboard: <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />,
    batches: <path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />,
    "assigned-batches": <path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />,
    learners: <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />,
    trainers: <path d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />,
    assignments: <path d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />,
    attendance: <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />,
    leaves: <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />,
    holidays: <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />,
    reports: <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
    notifications: <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />,
    settings: <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />,
    profile: <path d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />
  };
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
      {paths[name] || paths.dashboard}
    </svg>
  );
}
