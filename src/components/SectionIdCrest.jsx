export default function SectionIdCrest({ id, color = '#38bdf8', size = 20 }) {
  const shapes = {
    Viridia: (
      <>
        <polygon points="12,2 21,12 12,22 3,12" fill="none" stroke={color} strokeWidth="2" />
        <polygon points="12,6 17,12 12,18 7,12" fill={color} opacity="0.85" />
      </>
    ),
    Greenill: (
      <>
        <circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="2" />
        <polygon points="12,5 15,12 12,19 9,12" fill={color} opacity="0.85" />
      </>
    ),
    Skyly: (
      <>
        <polygon points="12,2 22,19 2,19" fill="none" stroke={color} strokeWidth="2" />
        <polygon points="12,8 17,17 7,17" fill={color} opacity="0.85" />
      </>
    ),
    Bluefull: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke={color} strokeWidth="2" />
        <circle cx="12" cy="12" r="4.5" fill={color} opacity="0.85" />
      </>
    ),
    Purplenum: (
      <>
        <polygon points="12,2 21,8 18,20 6,20 3,8" fill="none" stroke={color} strokeWidth="2" />
        <circle cx="12" cy="12" r="3.5" fill={color} opacity="0.85" />
      </>
    ),
    Pinkal: (
      <>
        <path d="M12 21s-7-4.5-7-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 16.5 12 21 12 21z" fill={color} opacity="0.85" />
      </>
    ),
    Redria: (
      <>
        <polygon points="12,2 20,7 20,17 12,22 4,17 4,7" fill="none" stroke={color} strokeWidth="2" />
        <polygon points="12,6 16,12 12,18 8,12" fill={color} opacity="0.9" />
      </>
    ),
    Oran: (
      <>
        <circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="2" />
        <path d="M12 3v18M3 12h18" stroke={color} strokeWidth="1.8" opacity="0.85" />
        <circle cx="12" cy="12" r="3.5" fill={color} />
      </>
    ),
    Yellowboze: (
      <>
        <polygon points="12,2 14.8,8.5 22,9.3 16.5,14 18.2,21 12,17.3 5.8,21 7.5,14 2,9.3 9.2,8.5" fill={color} opacity="0.88" />
      </>
    ),
    Whitill: (
      <>
        <polygon points="12,2 22,12 12,22 2,12" fill="none" stroke={color} strokeWidth="2" />
        <path d="M6 12h12M12 6v12" stroke={color} strokeWidth="2" />
        <circle cx="12" cy="12" r="2.5" fill="#ffffff" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ flexShrink: 0, filter: `drop-shadow(0 0 5px ${color}66)` }}
    >
      {shapes[id] || <circle cx="12" cy="12" r="7" fill={color} />}
    </svg>
  );
}
