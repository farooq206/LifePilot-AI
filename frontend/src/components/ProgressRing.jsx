// Circular completion indicator drawn with SVG (no chart library needed).
function ProgressRing({ percent, size = 120, label = 'complete' }) {
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(Math.max(percent, 0), 100) / 100);

  return (
    <div className="lp-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${percent}% ${label}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} className="lp-ring-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="lp-ring-value"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="lp-ring-text">
        <strong>{percent}%</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

export default ProgressRing;
