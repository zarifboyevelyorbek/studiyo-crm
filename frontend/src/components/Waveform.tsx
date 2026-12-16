import { useMemo } from "react";

interface Props {
  seed: number;
  bars?: number;
  className?: string;
}

// seed bo'yicha har doim bir xil chiqadigan to'lqin shakli
export default function Waveform({ seed, bars = 48, className = "" }: Props) {
  const heights = useMemo(() => {
    let x = seed * 9301 + 49297;
    return Array.from({ length: bars }, (_, i) => {
      x = (x * 9301 + 49297) % 233280;
      const r = x / 233280;
      const envelope = 0.35 + 0.65 * Math.abs(Math.sin((i / bars) * Math.PI * (2 + (seed % 3))));
      return 4 + r * 26 * envelope;
    });
  }, [seed, bars]);

  return (
    <svg
      viewBox={`0 0 ${bars * 4} 40`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {heights.map((h, i) => (
        <rect key={i} x={i * 4 + 0.5} y={20 - h / 2} width={2.2} height={h} rx={1.1} fill="currentColor" />
      ))}
    </svg>
  );
}
