export function BatchBarChart({ items = [], empty = "No batch attendance data yet" }) {
  if (!items.length) {
    return <p className="chart-empty">{empty}</p>;
  }

  return (
    <div className="bar-chart" role="list" aria-label="Batch attendance comparison">
      {items.map((item) => {
        const pct = item.value === null || item.value === undefined ? 0 : Math.max(0, Math.min(100, Number(item.value)));
        const hasData = item.value !== null && item.value !== undefined;
        const tone = !hasData
          ? "bar-muted"
          : pct >= 85
            ? "bar-emerald"
            : pct >= 75
              ? "bar-indigo"
              : pct >= 60
                ? "bar-amber"
                : "bar-rose";
        return (
          <div className="bar-row" role="listitem" key={item.label}>
            <div className="bar-meta">
              <strong>{item.label}</strong>
              <span>{hasData ? `${pct}%` : "No data"}</span>
            </div>
            <div className="bar-track">
              <div className={`bar-fill ${tone}`} style={{ width: `${hasData ? pct : 0}%` }} />
            </div>
            {item.caption && <small className="bar-caption">{item.caption}</small>}
          </div>
        );
      })}
    </div>
  );
}

export function StatusDonutChart({ present = 0, late = 0, absent = 0, onLeave = 0 }) {
  const segments = [
    { key: "Present", value: Number(present || 0), color: "#10b981" },
    { key: "Late", value: Number(late || 0), color: "#f59e0b" },
    { key: "Absent", value: Number(absent || 0), color: "#f43f5e" },
    { key: "On Leave", value: Number(onLeave || 0), color: "#3b82f6" }
  ];
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return <p className="chart-empty">No attendance records to visualize yet</p>;
  }

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const arcs = segments.reduce((acc, seg) => {
    const length = (seg.value / total) * circumference;
    const prevOffset = acc.length ? acc[acc.length - 1].nextOffset : 0;
    acc.push({ ...seg, length, offset: prevOffset, nextOffset: prevOffset + length });
    return acc;
  }, []);

  return (
    <div className="donut-layout">
      <svg className="donut-svg" viewBox="0 0 110 110" aria-label="Attendance breakdown chart">
        <circle cx="55" cy="55" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        {arcs.map((seg) => {
          if (seg.value <= 0) return null;
          return (
            <circle
              key={seg.key}
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="14"
              strokeDasharray={`${seg.length} ${circumference - seg.length}`}
              strokeDashoffset={-seg.offset}
              transform="rotate(-90 55 55)"
            />
          );
        })}
        <text x="55" y="52" textAnchor="middle" className="donut-total">{total}</text>
        <text x="55" y="66" textAnchor="middle" className="donut-label">Records</text>
      </svg>
      <ul className="donut-legend">
        {segments.map((seg) => (
          <li key={seg.key}>
            <span className="legend-dot" style={{ background: seg.color }} />
            <span className="legend-name">{seg.key}</span>
            <strong>{seg.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
