import React, { useId } from 'react';

export interface BillionBrandIconProps {
  className?: string;
  size?: number;
  variant?: 'squircle' | 'badge';
  decorative?: boolean;
  'data-testid'?: string;
}

/**
 * Bespoke 3D BILLION H 485/140 industrial emblem.
 * Fuses an isometric 3D engineering cube prism with the BILLION clamping tie-bars,
 * injection barrel axis, and a precision architectural "B" monogram.
 */
export const BillionBrandIcon: React.FC<BillionBrandIconProps> = ({
  className = '',
  size,
  variant = 'squircle',
  decorative = true,
  'data-testid': dataTestId,
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `b3d-bg-${uid}`;
  const rimId = `b3d-rim-${uid}`;
  const crimsonId = `b3d-crimson-${uid}`;
  const steelId = `b3d-steel-${uid}`;
  const amberId = `b3d-amber-${uid}`;
  const cubeTopId = `b3d-top-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      data-testid={dataTestId}
      className={className}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'BILLION H 485/140 3D Digital Twin'}
    >
      <defs>
        <linearGradient id={bgId} x1="16" y1="8" x2="112" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1c2940" />
          <stop offset="48%" stopColor="#101827" />
          <stop offset="100%" stopColor="#070b13" />
        </linearGradient>

        <linearGradient id={rimId} x1="64" y1="4" x2="64" y2="124" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="35%" stopColor="#94a3b8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.45" />
        </linearGradient>

        <linearGradient id={crimsonId} x1="20" y1="24" x2="108" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="45%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#9f1239" />
        </linearGradient>

        <linearGradient id={steelId} x1="28" y1="24" x2="100" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="52%" stopColor="#dbe4f0" />
          <stop offset="100%" stopColor="#8fa1b8" />
        </linearGradient>

        <linearGradient id={amberId} x1="62" y1="54" x2="102" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>

        <linearGradient id={cubeTopId} x1="64" y1="16" x2="64" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Outer One UI Squircle / Circular Badge */}
      {variant === 'squircle' ? (
        <>
          <rect x="4" y="4" width="120" height="120" rx="30" fill={`url(#${bgId})`} />
          <rect
            x="5"
            y="5"
            width="118"
            height="118"
            rx="29"
            fill="none"
            stroke={`url(#${rimId})`}
            strokeWidth="2"
          />
        </>
      ) : (
        <>
          <circle cx="64" cy="64" r="60" fill={`url(#${bgId})`} />
          <circle
            cx="64"
            cy="64"
            r="59"
            fill="none"
            stroke={`url(#${rimId})`}
            strokeWidth="2"
          />
        </>
      )}

      {/* Isometric 3D Spatial Frame (Cube Prism) */}
      <polygon
        points="64,16 106,40 64,64 22,40"
        fill={`url(#${cubeTopId})`}
      />
      <polygon
        points="64,16 106,40 106,88 64,112 22,88 22,40"
        fill="none"
        stroke="#94a3b8"
        strokeOpacity="0.34"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Subtle 3D internal isometric axes */}
      <path
        d="M64 16 L64 42 M22 88 L42 76.5 M106 88 L86 76.5"
        stroke="#64748b"
        strokeOpacity="0.28"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* BILLION Crimson Clamping Platen Base & Top Guard (H 485/140 Silhouette) */}
      <path
        d="M27 83.5 L64 104.5 L101 83.5 L101 75.5 L64 96.5 L27 75.5 Z"
        fill={`url(#${crimsonId})`}
      />
      <path
        d="M32 39 L64 21 L96 39 L91 42.5 L64 27.5 L37 42.5 Z"
        fill={`url(#${crimsonId})`}
        opacity="0.92"
      />

      {/* Horizontal Clamping Tie-Bars + Precision Injection Barrel Axis */}
      <rect x="29" y="51.5" width="70" height="3.2" rx="1.6" fill="#64748b" opacity="0.55" />
      <rect x="29" y="73.3" width="70" height="3.2" rx="1.6" fill="#64748b" opacity="0.55" />

      {/* Sculpted Brushed-Steel Architectural "B" Monogram + Mold Core */}
      <path
        d="M41 40.5 H66.5 C76 40.5 82 45.2 82 52.3 C82 57.2 78.9 60.8 73.6 62.2 C80.2 63.7 84.2 68.1 84.2 74.2 C84.2 82.4 77.6 87.5 67.2 87.5 H41 Z M52.2 49.4 V58.6 H64.6 C68.8 58.6 71.2 56.8 71.2 54 C71.2 51.2 68.8 49.4 64.6 49.4 Z M52.2 66.8 V78.4 H66 C70.8 78.4 73.4 76.4 73.4 72.6 C73.4 68.9 70.8 66.8 66 66.8 Z"
        fill={`url(#${steelId})`}
      />

      {/* Precision Injection Screw / Nozzle Energy Core Accent */}
      <polygon
        points="88,58 103,64 88,70 91.5,64"
        fill={`url(#${amberId})`}
      />
      <rect x="78" y="62.2" width="12" height="3.6" rx="1.8" fill={`url(#${amberId})`} />

      {/* 3D Isometric Corner Nodes */}
      <circle cx="64" cy="16" r="3" fill="#e2e8f0" />
      <circle cx="106" cy="40" r="2.6" fill="#fb7185" />
      <circle cx="22" cy="40" r="2.6" fill="#38bdf8" />
    </svg>
  );
};
