export function HeroDiagram() {
  return (
    <svg viewBox="0 0 520 300" className="h-auto w-full" role="img" aria-label="ML lineage path from source tables to features to model versions to deployment">
      <defs>
        <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="hsl(199 89% 55%)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="hsl(158 64% 45%)" stopOpacity="0.9" />
        </linearGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* edges */}
      <g stroke="url(#edge)" strokeWidth="2" fill="none">
        <path d="M90 70 C150 70 150 150 210 150" />
        <path d="M90 150 C150 150 150 150 210 150" />
        <path d="M90 230 C150 230 150 150 210 150" />
        <path d="M290 150 C350 150 350 90 410 90" />
        <path d="M290 150 C350 150 350 210 410 210" />
      </g>

      {/* source tables */}
      {[70, 150, 230].map((y, i) => (
        <g key={i}>
          <rect x="20" y={y - 18} width="70" height="36" rx="7" fill="hsl(217 33% 14%)" stroke="hsl(199 89% 55%)" strokeOpacity="0.5" />
          <text x="55" y={y + 4} textAnchor="middle" fontSize="10" fill="hsl(210 40% 90%)">
            {["subscriptions", "events", "billing"][i]}
          </text>
        </g>
      ))}

      {/* feature hub */}
      <circle cx="250" cy="150" r="40" fill="hsl(158 64% 45% / 0.12)" stroke="hsl(158 64% 45%)" strokeWidth="1.5" filter="url(#soft)" />
      <text x="250" y="146" textAnchor="middle" fontSize="11" fill="hsl(158 64% 60%)" fontWeight="700">features</text>
      <text x="250" y="160" textAnchor="middle" fontSize="9" fill="hsl(215 20% 70%)">Feast</text>

      {/* model version + deployment */}
      <g>
        <rect x="410" y="72" width="90" height="36" rx="7" fill="hsl(217 33% 14%)" stroke="hsl(158 64% 45%)" strokeOpacity="0.6" />
        <text x="455" y="94" textAnchor="middle" fontSize="10" fill="hsl(210 40% 90%)">model v3</text>
        <rect x="410" y="192" width="90" height="36" rx="7" fill="hsl(217 33% 14%)" stroke="hsl(0 72% 55%)" strokeOpacity="0.6" />
        <text x="455" y="214" textAnchor="middle" fontSize="10" fill="hsl(210 40% 90%)">deployment</text>
      </g>

      {/* leakage marker */}
      <circle cx="90" cy="70" r="6" fill="hsl(0 72% 55%)" className="animate-pulse-ring" />
    </svg>
  );
}
