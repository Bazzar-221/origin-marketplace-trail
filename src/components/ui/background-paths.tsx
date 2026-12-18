import { motion, useReducedMotion } from "framer-motion";

function FloatingPaths({ position, reduceMotion }: { position: number; reduceMotion: boolean }) {
  const paths = Array.from({ length: 36 }, (_, i) => ({
    id: i,
    d: `M-${380 - i * 5 * position} -${189 + i * 6}C-${
      380 - i * 5 * position
    } -${189 + i * 6} -${312 - i * 5 * position} ${216 - i * 6} ${
      152 - i * 5 * position
    } ${343 - i * 6}C${616 - i * 5 * position} ${470 - i * 6} ${
      684 - i * 5 * position
    } ${875 - i * 6} ${684 - i * 5 * position} ${875 - i * 6}`,
    width: 0.8 + i * 0.02,
  }));

  return (
    <g>
      {paths.map((path) => (
        <motion.path
          key={`${position}-${path.id}`}
          d={path.d}
          stroke="currentColor"
          strokeWidth={path.width}
          strokeOpacity={0.25}
          strokeLinecap="round"
          fill="none"
          initial={reduceMotion ? false : { pathLength: 0.65, pathOffset: 0, opacity: 0.8 }}
          animate={
            reduceMotion
              ? { pathLength: 0.72, opacity: 0.85, pathOffset: 0 }
              : {
                  pathLength: [0.65, 0.82, 0.65],
                  opacity: [0.8, 1, 0.8],
                  pathOffset: [0, 0.28, 0],
                }
          }
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  duration: 24 + (path.id % 7),
                  repeat: Number.POSITIVE_INFINITY,
                  ease: "linear",
                }
          }
        />
      ))}
    </g>
  );
}

export function BackgroundPaths() {
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = prefersReducedMotion ?? false;

  return (
    <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
      <svg
        className="size-full text-[#A89572]"
        width="100%"
        height="100%"
        viewBox="-580 -410 1460 1100"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        role="presentation"
      >
        <title>Subtle animated background paths</title>
        <FloatingPaths position={1} reduceMotion={reduceMotion} />
        <FloatingPaths position={-1} reduceMotion={reduceMotion} />
      </svg>
    </div>
  );
}
