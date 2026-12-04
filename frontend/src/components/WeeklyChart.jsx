// Bar chart of tasks completed and created per day, drawn with SVG.
function WeeklyChart({ days }) {
  const width = 420;
  const height = 170;
  const base = height - 28;
  const top = 12;
  const max = Math.max(1, ...days.flatMap(day => [day.completed, day.created]));
  const slot = width / days.length;
  const barWidth = Math.min(16, slot / 3);
  const scale = value => ((base - top) * value) / max;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="lp-chart" role="img"
         aria-label="Tasks completed and created in the last 7 days">
      <line x1="0" x2={width} y1={base} y2={base} className="lp-chart-axis" />

      {days.map((day, index) => {
        const centre = slot * index + slot / 2;
        return (
          <g key={day.date}>
            <rect x={centre - barWidth - 1} y={base - scale(day.completed)} width={barWidth}
                  height={scale(day.completed)} rx="3" className="lp-bar-completed">
              <title>{`${day.label}: ${day.completed} completed`}</title>
            </rect>
            <rect x={centre + 1} y={base - scale(day.created)} width={barWidth}
                  height={scale(day.created)} rx="3" className="lp-bar-created">
              <title>{`${day.label}: ${day.created} created`}</title>
            </rect>
            {day.completed > 0 && (
              <text x={centre - barWidth / 2 - 1} y={base - scale(day.completed) - 4}
                    textAnchor="middle" className="lp-chart-value">{day.completed}</text>
            )}
            <text x={centre} y={height - 8} textAnchor="middle" className="lp-chart-label">{day.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default WeeklyChart;
