import { useRef, useEffect } from 'react';
import gsap from 'gsap';
import './EntryHintOverlay.css';

interface Props {
  visible: boolean;
  durationMs?: number;
  onDone?: () => void;
}

export function EntryHintOverlay({ visible, durationMs = 7000, onDone }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef       = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!visible) return;

    const container = containerRef.current;
    const img       = imgRef.current;
    if (!container || !img) return;

    // Reset to fully visible before starting
    gsap.set(container, { opacity: 1 });
    gsap.set(img,       { y: 0, opacity: 1 });

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      // No looping motion — show static for 3 s then fade out
      const timer = setTimeout(() => {
        gsap.to(container, {
          opacity:    0,
          duration:   0.25,
          onComplete: () => onDone?.(),
        });
      }, 3000);
      return () => clearTimeout(timer);
    }

    // ── Full looping animation ────────────────────────────────────────────
    // Each cycle:
    //   0.9 s — glide up 28 px (power2.out)
    //   0.2 s — fade to 0.6 (overlapped with last 0.2 s of the glide)
    //   0   s — snap back to y:0, opacity:1 instantly
    //   0.25 s — pause before next cycle
    const tl = gsap.timeline({ repeat: -1 });
    tl.to(img, { y: -28, duration: 0.9, ease: 'power2.out' });
    tl.to(img, { opacity: 0.6, duration: 0.2 }, '-=0.2');
    tl.set(img, { y: 0, opacity: 1 });
    tl.to(img, { duration: 0.25 }); // pause — animates nothing, advances time

    // After durationMs: kill loop, fade the whole overlay out, call onDone
    const doneTimer = setTimeout(() => {
      tl.kill();
      gsap.to(container, {
        opacity:    0,
        duration:   0.25,
        onComplete: () => onDone?.(),
      });
    }, durationMs);

    return () => {
      tl.kill();
      clearTimeout(doneTimer);
    };
  }, [visible, durationMs, onDone]);

  if (!visible) return null;

  return (
    <div className="entry-hint-overlay" ref={containerRef} aria-hidden="true">
      <img
        ref={imgRef}
        className="entry-hint-img"
        src="/entry-hint.png"
        alt=""
        draggable={false}
      />
      <p className="entry-hint-text">Swipe up for more</p>
    </div>
  );
}
