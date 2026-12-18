import { useEffect, useRef, useState, type ReactNode } from "react";

export function Reveal({ children }: { children: ReactNode }) {
  const elementRef = useRef<HTMLDivElement>(null);
  // Keep server-rendered content visible so an observer or hydration failure
  // can never turn the entire homepage into a blank screen.
  const [revealed, setRevealed] = useState(true);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setRevealed(true);
      return;
    }

    let observer: IntersectionObserver | undefined;
    try {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            setRevealed(true);
            observer?.disconnect();
          }
        },
        { threshold: 0.08 },
      );
      setRevealed(false);
      observer.observe(element);
    } catch {
      setRevealed(true);
    }
    return () => observer?.disconnect();
  }, []);

  return (
    <div ref={elementRef} className="home-reveal" data-revealed={revealed}>
      {children}
    </div>
  );
}
