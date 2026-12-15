import { qrMatrix } from "@/lib/qr";

/** The SAMA mark in plain black, so it reads as part of the code. */
const MARK_PATHS = [
  "M12.4045 40.6518C7.09734 20.6101 21.7898 0 42.5223 0H62C78.5685 0 92 13.4315 92 30V186C92 202.569 78.5685 216 62 216H41.9217C21.3593 216 6.64315 195.697 11.6409 175.751C17.6093 151.932 23.4671 121.908 22.5965 98.3368C21.9503 80.841 17.3121 59.1844 12.4045 40.6518Z",
  "M185.431 40.7636C190.798 20.693 176.099 0 155.323 0H135C118.431 0 105 13.4315 105 30V186C105 202.569 118.431 216 135 216H155.931C176.535 216 191.26 195.617 186.205 175.642C180.181 151.84 174.279 121.872 175.158 98.3368C175.81 80.8762 180.481 59.2715 185.431 40.7636Z",
];

/** Modules left clear in the middle for the logo (odd, so it sits on the centre module). About 7% of the code, well inside what level M can repair. */
const LOGO_MODULES = 9;

/**
 * QR code for a short string, drawn as one SVG path on a white tile (scanners need dark on light), with the SAMA
 * mark in a rounded tile over the centre.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const rows = qrMatrix(value);
  if (!rows) return null;
  const quiet = 3;
  const n = rows.length;
  const size = n + quiet * 2;
  const from = Math.floor((n - LOGO_MODULES) / 2);
  const inLogo = (x: number, y: number) =>
    x >= from && x < from + LOGO_MODULES && y >= from && y < from + LOGO_MODULES;
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  // Data modules are round dots; the three corner finders are drawn as rounded squares below.
  const r = 0.46;
  const d = rows
    .flatMap((row, y) =>
      row.map((dark, x) =>
        dark && !inLogo(x, y) && !inFinder(x, y)
          ? `M${x + quiet + 0.5 - r} ${y + quiet + 0.5}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
          : "",
      ),
    )
    .join("");
  const finders = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ];

  const tile = LOGO_MODULES;
  const tx = quiet + from;
  const markH = tile * 0.64;
  const markW = (markH * 198) / 216;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="geometricPrecision"
      className="size-full rounded-2xl bg-white"
    >
      <path d={d} fill="#000" />
      {finders.map(([fx, fy]) => (
        <g key={`${fx}-${fy}`} shapeRendering="geometricPrecision">
          <rect x={quiet + fx!} y={quiet + fy!} width={7} height={7} rx={2.2} fill="#000" />
          <rect x={quiet + fx! + 1} y={quiet + fy! + 1} width={5} height={5} rx={1.5} fill="#fff" />
          <rect x={quiet + fx! + 2} y={quiet + fy! + 2} width={3} height={3} rx={1.1} fill="#000" />
        </g>
      ))}
      <rect
        x={tx + 0.6}
        y={tx + 0.6}
        width={tile - 1.2}
        height={tile - 1.2}
        rx={2.2}
        fill="#fff"
        shapeRendering="geometricPrecision"
      />
      <svg
        x={tx + (tile - markW) / 2}
        y={tx + (tile - markH) / 2}
        width={markW}
        height={markH}
        viewBox="0 0 198 216"
        shapeRendering="geometricPrecision"
      >
        {MARK_PATHS.map((d) => (
          <path key={d} d={d} fill="#000" />
        ))}
      </svg>
    </svg>
  );
}
