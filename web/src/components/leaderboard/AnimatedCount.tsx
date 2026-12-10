import { type ReactElement, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface AnimatedCountProps {
  value: number;
  className?: string;
}

const DURATION_MS = 550;
const numberFormatter = new Intl.NumberFormat();

export function AnimatedCount({
  value,
  className = "",
}: AnimatedCountProps): ReactElement {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReducedMotion) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const delta = value - startValue;
    if (delta === 0) {
      return;
    }

    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number): void => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / DURATION_MS, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + delta * eased);

      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [value, prefersReducedMotion]);

  const polarityClass = value < 0 ? "text-negative" : "text-positive";
  const prefix = displayValue > 0 ? "+" : "";

  return (
    <span
      className={`font-mono font-semibold tabular-nums ${polarityClass} ${className}`}
    >
      {prefix}
      {numberFormatter.format(displayValue)}
    </span>
  );
}
