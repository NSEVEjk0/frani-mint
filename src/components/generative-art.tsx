import { artSpec, hashString, prng } from "@/lib/shared/generative";
import { cn } from "@/lib/utils";

interface Props {
  seed?: number | null;
  style?: string | null;
  palette?: string | null;
  className?: string;
  title?: string;
}

/**
 * Deterministic generative artwork rendered as SVG. Every seed produces the
 * same composition for a given style and palette, and the generator mirrors
 * the traits recorded in the asset metadata.
 */
export function GenerativeArt({ seed, style, palette, className, title = "Generative artwork" }: Props) {
  const spec = artSpec({ seed, style, palette });
  const colors = spec.colors;
  const [light, mid, deep, shade] = colors;
  const uid = `ga-${spec.style}-${spec.palette}-${spec.seed}`;
  const rand = prng(spec.seed ^ hashString(`${spec.style}:${spec.palette}`));
  const round2 = (value: number) => Math.round(value * 100) / 100;
  // Rounded to two decimals so server and client produce identical SVG markup.
  const between = (min: number, max: number) => round2(min + rand() * (max - min));
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length) % items.length];

  const defs = (
    <defs>
      <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stopColor={shade} />
        <stop offset="55%" stopColor={deep} stopOpacity="0.82" />
        <stop offset="100%" stopColor={shade} />
      </linearGradient>
      <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor={light} stopOpacity="0.9" />
        <stop offset="42%" stopColor={mid} stopOpacity="0.42" />
        <stop offset="100%" stopColor={mid} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${uid}-accent`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={light} />
        <stop offset="58%" stopColor={mid} />
        <stop offset="100%" stopColor={deep} />
      </linearGradient>
      <linearGradient id={`${uid}-soft`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={light} stopOpacity="0.22" />
        <stop offset="100%" stopColor={shade} stopOpacity="0.05" />
      </linearGradient>
      <radialGradient id={`${uid}-core`} cx="45%" cy="40%" r="65%">
        <stop offset="0%" stopColor="#fffaf0" stopOpacity="0.95" />
        <stop offset="28%" stopColor={light} stopOpacity="0.9" />
        <stop offset="100%" stopColor={mid} stopOpacity="0.15" />
      </radialGradient>
      <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={light} stopOpacity="0" />
        <stop offset="50%" stopColor={light} stopOpacity="0.34" />
        <stop offset="100%" stopColor={light} stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${uid}-vignette`} cx="50%" cy="46%" r="72%">
        <stop offset="55%" stopColor="#000" stopOpacity="0" />
        <stop offset="100%" stopColor="#000" stopOpacity="0.58" />
      </radialGradient>
    </defs>
  );

  const frame = (
    <>
      <rect width="600" height="600" fill={`url(#${uid}-vignette)`} />
      <rect x="18" y="18" width="564" height="564" fill="none" stroke={light} strokeOpacity="0.12" />
    </>
  );

  const renderStyle = () => {
    if (spec.style === "strata") {
      const bands = 10 + Math.floor(rand() * 5);
      const seam = between(120, 420);
      return (
        <>
          <rect width="600" height="600" fill={`url(#${uid}-bg)`} />
          <circle cx={between(170, 430)} cy={between(110, 250)} r={between(120, 190)} fill={`url(#${uid}-glow)`} opacity="0.7" />
          {Array.from({ length: bands }, (_, i) => {
            const y = 55 + i * (490 / bands) + between(-10, 10);
            const amp = between(8, 28);
            const fill = pick([light, mid, deep]);
            return (
              <g key={i}>
                <path
                  d={`M -20 ${y} C 110 ${y - amp}, 210 ${y + amp}, 310 ${y - amp * 0.6} S 500 ${y + amp * 0.8}, 620 ${y - amp * 0.4} L 620 ${y + 72} L -20 ${y + 72} Z`}
                  fill={fill}
                  fillOpacity={0.08 + (i % 4) * 0.045}
                  stroke={light}
                  strokeOpacity={0.12}
                  strokeWidth="0.8"
                />
                {i % 3 === 1 ? (
                  <path
                    d={`M -20 ${y + 34} C 150 ${y + 20}, 320 ${y + 48}, 620 ${y + 26}`}
                    fill="none"
                    stroke={light}
                    strokeOpacity="0.32"
                    strokeWidth="0.9"
                  />
                ) : null}
              </g>
            );
          })}
          <rect x={seam} y="0" width={between(28, 80)} height="600" fill={`url(#${uid}-soft)`} opacity="0.4" />
          <line x1={seam} y1="0" x2={seam} y2="600" stroke={light} strokeOpacity="0.34" strokeWidth="1" />
          <circle cx={between(90, 510)} cy={between(170, 440)} r={between(3, 7)} fill={light} fillOpacity="0.8" />
          {Array.from({ length: 14 }, (_, i) => (
            <circle
              key={`d${i}`}
              cx={between(30, 570)}
              cy={between(30, 570)}
              r={between(0.7, 1.8)}
              fill={light}
              fillOpacity={between(0.15, 0.55)}
            />
          ))}
        </>
      );
    }

    if (spec.style === "aperture") {
      const cx = between(255, 345);
      const cy = between(250, 335);
      const rings = 10 + Math.floor(rand() * 5);
      return (
        <>
          <rect width="600" height="600" fill={`url(#${uid}-bg)`} />
          <circle cx={cx} cy={cy} r="330" fill={`url(#${uid}-glow)`} opacity="0.62" />
          {Array.from({ length: 28 }, (_, i) => {
            const a = (i / 28) * Math.PI * 2 + rand() * 0.08;
            return (
              <line
                key={`r${i}`}
                x1={round2(cx + Math.cos(a) * 60)}
                y1={round2(cy + Math.sin(a) * 60)}
                x2={round2(cx + Math.cos(a) * 360)}
                y2={round2(cy + Math.sin(a) * 360)}
                stroke={light}
                strokeOpacity={i % 4 === 0 ? 0.24 : 0.08}
                strokeWidth="0.8"
              />
            );
          })}
          {Array.from({ length: rings }, (_, i) => {
            const factor = 1 - i / (rings + 2.5);
            return (
              <ellipse
                key={`e${i}`}
                cx={round2(cx + Math.sin(i * 1.7) * 5)}
                cy={round2(cy + Math.cos(i * 1.3) * 4)}
                rx={260 * factor}
                ry={190 * factor}
                fill="none"
                stroke={i % 3 === 0 ? light : mid}
                strokeOpacity={i % 3 === 0 ? 0.5 : 0.22}
                strokeWidth={i % 4 === 0 ? 1.5 : 0.8}
                transform={`rotate(${i * 11 + 15} ${cx} ${cy})`}
              />
            );
          })}
          <circle cx={cx} cy={cy} r={between(60, 88)} fill={`url(#${uid}-core)`} />
          <circle cx={cx} cy={cy} r={between(16, 24)} fill={shade} opacity="0.72" />
          <circle cx={cx + between(28, 46)} cy={cy - between(18, 36)} r="3.2" fill="#fff7e6" fillOpacity="0.9" />
          <path
            d={`M ${cx - 250} ${cy + 130} Q ${cx} ${cy - 160} ${cx + 250} ${cy + 130}`}
            fill="none"
            stroke={light}
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          <rect x="0" y="0" width="600" height="16" fill={shade} opacity="0.25" />
          <rect x="0" y="584" width="600" height="16" fill={shade} opacity="0.25" />
        </>
      );
    }

    if (spec.style === "bloom") {
      const cx = between(265, 335);
      const cy = between(265, 335);
      const baseRotation = between(0, 360);
      const petals = 8 + Math.floor(rand() * 4);
      const layer = (count: number, maxRx: number, maxRy: number, opacity: number, offset: number) =>
        Array.from({ length: count }, (_, i) => {
          const angle = baseRotation + offset + (i / count) * 360 + between(-8, 8);
          const rx = between(maxRx * 0.72, maxRx);
          const ry = between(maxRy * 0.7, maxRy);
          const dist = rx * 0.52;
          const px = round2(cx + Math.cos(((angle - 90) * Math.PI) / 180) * dist);
          const py = round2(cy + Math.sin(((angle - 90) * Math.PI) / 180) * dist);
          return (
            <ellipse
              key={`${offset}-${i}`}
              cx={px}
              cy={py}
              rx={rx}
              ry={ry}
              fill={pick([light, mid, deep])}
              fillOpacity={opacity * between(0.7, 1.1)}
              stroke={light}
              strokeOpacity="0.18"
              strokeWidth="0.7"
              transform={`rotate(${angle} ${px} ${py})`}
            />
          );
        });
      return (
        <>
          <rect width="600" height="600" fill={`url(#${uid}-bg)`} />
          <circle cx={cx} cy={cy} r="300" fill={`url(#${uid}-glow)`} opacity="0.58" />
          <circle cx={cx} cy={cy} r="210" fill="none" stroke={light} strokeOpacity="0.12" strokeDasharray="2 9" />
          {layer(petals, 235, 72, 0.25, 0)}
          {layer(petals, 170, 58, 0.36, 180 / petals)}
          {layer(Math.max(5, petals - 3), 112, 42, 0.46, 90 / petals)}
          <circle cx={cx} cy={cy} r="34" fill={`url(#${uid}-core)`} />
          <circle cx={cx} cy={cy} r="9" fill={shade} opacity="0.8" />
          <circle cx={cx + 156} cy={cy - 112} r="3.2" fill={light} fillOpacity="0.85" />
          <path
            d={`M ${cx - 235} ${cy + 190} C ${cx - 70} ${cy + 70}, ${cx + 90} ${cy + 260}, ${cx + 250} ${cy + 150}`}
            fill="none"
            stroke={light}
            strokeOpacity="0.28"
            strokeWidth="1"
          />
        </>
      );
    }

    if (spec.style === "signal") {
      const centerY = between(250, 360);
      const waves = 4 + Math.floor(rand() * 2);
      const phase = between(0, 6);
      return (
        <>
          <rect width="600" height="600" fill={`url(#${uid}-bg)`} />
          <circle cx={between(180, 430)} cy={centerY} r="260" fill={`url(#${uid}-glow)`} opacity="0.45" />
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`v${i}`} x1={60 + i * 60} y1="40" x2={60 + i * 60} y2="560" stroke={light} strokeOpacity={i % 3 === 0 ? 0.16 : 0.07} strokeWidth="0.7" />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`h${i}`} x1="40" y1={60 + i * 60} x2="560" y2={60 + i * 60} stroke={light} strokeOpacity={i % 3 === 0 ? 0.16 : 0.07} strokeWidth="0.7" />
          ))}
          {Array.from({ length: waves }, (_, i) => {
            const amp = between(18, 58);
            const freq = between(1.5, 3.2);
            const y = centerY + (i - (waves - 1) / 2) * 36;
            const points: string[] = [];
            for (let x = 30; x <= 570; x += 12) {
              const yy = y + Math.sin((x / 600) * Math.PI * 2 * freq + phase + i * 0.9) * amp;
              points.push(`${x === 30 ? "M" : "L"} ${x} ${yy.toFixed(1)}`);
            }
            return (
              <path
                key={`w${i}`}
                d={points.join(" ")}
                fill="none"
                stroke={i === Math.floor(waves / 2) ? light : mid}
                strokeOpacity={i === Math.floor(waves / 2) ? 0.72 : 0.26}
                strokeWidth={i === Math.floor(waves / 2) ? 1.7 : 0.8}
              />
            );
          })}
          {Array.from({ length: 7 }, (_, i) => {
            const h = between(14, 90);
            const x = 84 + i * 72;
            return (
              <rect
                key={`b${i}`}
                x={x}
                y={500 - h}
                width="4"
                height={h}
                fill={i % 2 ? mid : light}
                fillOpacity={between(0.25, 0.6)}
              />
            );
          })}
          <line x1="40" y1={centerY} x2="560" y2={centerY} stroke={light} strokeOpacity="0.22" strokeWidth="0.8" />
          <circle cx={between(140, 460)} cy={centerY} r={between(4, 7)} fill={light} />
          <circle cx={between(140, 460)} cy={centerY} r={between(14, 22)} fill="none" stroke={light} strokeOpacity="0.28" />
          <rect x="40" y="40" width="520" height="520" fill="none" stroke={light} strokeOpacity="0.1" />
        </>
      );
    }

    if (spec.style === "obsidian") {
      const midX = between(250, 360);
      const tilt = between(-22, 22);
      return (
        <>
          <rect width="600" height="600" fill={`url(#${uid}-bg)`} />
          <polygon points={`0,600 0,${between(150, 250)} ${midX},${between(60, 180)} 600,${between(280, 380)} 600,600`} fill={shade} opacity="0.6" />
          <polygon points={`${midX - 150},600 ${midX - 95},${between(120, 190)} ${midX + 55},${between(70, 140)} ${midX + 110},600`} fill={`url(#${uid}-accent)`} opacity="0.26" />
          <polygon points={`${midX - 95},${between(120, 190)} ${midX + 55},${between(70, 140)} ${midX + 100},${between(250, 330)} ${midX - 42},${between(300, 360)}`} fill={light} opacity="0.08" />
          <polygon points={`0,${between(420, 500)} 0,600 ${between(180, 300)},600`} fill={mid} opacity="0.16" />
          <polygon points={`600,${between(380, 470)} 600,600 ${between(320, 460)},600`} fill={deep} opacity="0.34" />
          <line x1={midX - 95} y1={between(120, 190)} x2={midX - 42} y2={between(300, 360)} stroke={light} strokeOpacity="0.4" strokeWidth="1" />
          <line x1={midX + 55} y1={between(70, 140)} x2={midX + 100} y2={between(250, 330)} stroke={light} strokeOpacity="0.26" strokeWidth="0.9" />
          <line x1="60" y1={between(120, 480)} x2="540" y2={between(120, 480)} stroke={light} strokeOpacity="0.14" strokeWidth="0.8" transform={`rotate(${tilt} 300 300)`} />
          <circle cx={between(330, 470)} cy={between(140, 250)} r={between(62, 96)} fill="none" stroke={light} strokeOpacity="0.38" strokeWidth="1" />
          <circle cx={between(390, 460)} cy={between(170, 220)} r="4" fill={light} fillOpacity="0.85" />
          <path
            d={`M 60 ${between(450, 520)} L 540 ${between(150, 220)}`}
            stroke={`url(#${uid}-beam)`}
            strokeWidth="34"
            opacity="0.5"
          />
        </>
      );
    }

    // Default: meridian
    const cx = between(255, 345);
    const sunY = between(235, 290);
    const sunR = between(68, 96);
    const ridges = 12;
    return (
      <>
        <rect width="600" height="600" fill={`url(#${uid}-bg)`} />
        <circle cx={cx} cy={sunY} r="310" fill={`url(#${uid}-glow)`} opacity="0.7" />
        <circle cx={cx} cy={sunY} r={sunR + 64} fill="none" stroke={light} strokeOpacity="0.16" strokeWidth="0.8" />
        <circle cx={cx} cy={sunY} r={sunR + 32} fill="none" stroke={light} strokeOpacity="0.22" strokeWidth="0.8" strokeDasharray="1 7" />
        <circle cx={cx} cy={sunY} r={sunR} fill={`url(#${uid}-accent)`} />
        <circle cx={cx - sunR * 0.28} cy={sunY - sunR * 0.22} r={sunR * 0.62} fill={`url(#${uid}-core)`} opacity="0.86" />
        <line x1={cx} y1="0" x2={cx} y2={sunY - sunR - 20} stroke={light} strokeOpacity="0.32" strokeWidth="0.8" />
        <circle cx={cx} cy={sunY - sunR - 28} r="2.6" fill={light} fillOpacity="0.9" />
        {Array.from({ length: ridges }, (_, i) => {
          const t = i / (ridges - 1);
          const y = 352 + i * 18 + between(-3, 3);
          const amp = 12 + i * 5;
          return (
            <path
              key={`ridge${i}`}
              d={`M -20 ${y} C 120 ${y - amp}, 240 ${y + amp * 0.7}, 360 ${y - amp * 0.4} S 510 ${y + amp}, 620 ${y - amp * 0.2} L 620 620 L -20 620 Z`}
              fill={i % 2 === 0 ? shade : deep}
              fillOpacity={0.22 + t * 0.46}
              stroke={light}
              strokeOpacity={0.12 + t * 0.13}
              strokeWidth="0.8"
            />
          );
        })}
        <path
          d="M 0 392 C 160 350, 280 415, 420 380 S 560 398, 600 372"
          fill="none"
          stroke={light}
          strokeOpacity="0.44"
          strokeWidth="1.1"
        />
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={`s${i}`} cx={between(40, 560)} cy={between(390, 560)} r={between(1, 2.4)} fill={light} fillOpacity={between(0.25, 0.7)} />
        ))}
      </>
    );
  };

  return (
    <svg
      viewBox="0 0 600 600"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`${title} — ${spec.style}, ${spec.palette}, seed ${spec.seed}`}
      className={cn("block h-full w-full", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      {defs}
      <rect width="600" height="600" fill={shade} />
      {renderStyle()}
      {frame}
    </svg>
  );
}
