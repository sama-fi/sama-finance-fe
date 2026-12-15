/**
 * Artwork behind the share card: a rust-to-cream sky dotted with halftone, a hill town with a fort on a rocky headland at the
 * right, and calm water with its reflection. Drawn here as vectors so the card needs no image file and stays sharp at any size.
 */
export function ShareArt() {
  // Little white houses stepping down the slope, three loose rows: x, y, width, height.
  const houses: Array<[number, number, number, number]> = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 11; i++)
      houses.push([
        388 + i * 8.6 + (row % 2) * 3,
        151 + row * 6.5 - (i % 3) * 1.4,
        4.5 + ((i + row) % 3),
        3.5 + ((i * 2 + row) % 3),
      ]);
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 480 240"
      preserveAspectRatio="xMaxYMax slice"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <linearGradient id="share-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f1303" />
          <stop offset=".4" stopColor="#8f2c08" />
          <stop offset=".66" stopColor="#cf6a25" />
          <stop offset=".86" stopColor="#f4b67c" />
          <stop offset="1" stopColor="#fde4c2" />
        </linearGradient>
        <linearGradient id="share-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0b784" />
          <stop offset=".5" stopColor="#c8601f" />
          <stop offset="1" stopColor="#7d300d" />
        </linearGradient>
        <linearGradient id="share-dots-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".5" />
          <stop offset=".8" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity=".2" />
        </linearGradient>
        <mask id="share-dots-mask">
          <rect width="480" height="176" fill="url(#share-dots-fade)" />
        </mask>
        <pattern id="share-dots" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.05" fill="#ffd8a8" />
        </pattern>
        <linearGradient id="share-hill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d27a3d" />
          <stop offset="1" stopColor="#8e3410" />
        </linearGradient>
      </defs>

      {/* sky, halftone and the far shore */}
      <rect width="480" height="176" fill="url(#share-sky)" />
      <rect width="480" height="176" fill="url(#share-dots)" mask="url(#share-dots-mask)" opacity=".55" />
      <path
        d="M0 170 C30 163 70 166 110 161 S190 166 240 162 S310 168 340 166 L340 176 L0 176Z"
        fill="#d98f56"
        opacity=".55"
      />

      {/* sea, with the headland mirrored in it */}
      <rect y="176" width="480" height="64" fill="url(#share-sea)" />
      <path
        d="M310 176 H480 V214 C440 208 420 200 390 196 C360 192 330 188 310 176Z"
        fill="#8e3410"
        opacity=".4"
      />
      {[182, 188, 195, 203, 212, 222].map((y, i) => (
        <rect
          key={y}
          x={20 + i * 37}
          y={y}
          width={120 - i * 8}
          height=".9"
          rx=".45"
          fill="#fff3dc"
          opacity={0.28 - i * 0.03}
        />
      ))}

      {/* headland */}
      <path
        d="M296 176 L318 166 C336 160 346 150 364 138 C384 122 402 108 424 98 L452 92 L480 94 V176Z"
        fill="url(#share-hill)"
      />
      <path
        d="M296 176 L322 168 C340 166 352 160 366 152 C350 158 330 164 296 176Z"
        fill="#f3c08c"
        opacity=".55"
      />
      <path d="M360 176 L372 150 L384 160 L394 142 L400 176Z" fill="#f0b47c" opacity=".45" />

      {/* fort on the crest: a wall and a row of columns */}
      <rect x="412" y="92" width="68" height="6" fill="#e9a566" />
      <rect x="416" y="80" width="56" height="2.6" fill="#f6cfa0" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={418 + i * 6.4} y="82.6" width="2.4" height="9.4" fill="#f6cfa0" />
      ))}

      {/* trees and houses */}
      {[
        [378, 150, 5, 9],
        [388, 146, 4, 8],
        [440, 138, 5, 9],
        [474, 140, 4, 8],
      ].map(([x, y, rx, ry]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} fill="#6f2509" opacity=".85" />
      ))}
      {houses.map(([x, y, w, h]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill="#fdeccf" opacity=".92" />
      ))}
      <rect x="360" y="172" width="120" height="4" fill="#b9662d" opacity=".6" />
    </svg>
  );
}
