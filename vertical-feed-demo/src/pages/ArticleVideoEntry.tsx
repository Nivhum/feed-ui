import { useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import gsap from 'gsap';
import { Volume2, VolumeX } from 'lucide-react';
import './article-video-entry.css';

interface Props {
  src: string;
  title: string;
  fullTitle: string;
  onOpenFeed: () => void;
}

export interface ArticleVideoEntryHandle {
  container: HTMLDivElement | null;
  video:     HTMLVideoElement | null;
}

const HINT_SESSION_KEY = 'ave_hint_shown';


// ─── Icons (lucide-react) ─────────────────────────────────────────────────────

function IconArrowUp() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" aria-hidden="true">
      <path d="M7 16l5-5 5 5H7zm5-9l-7 7h14l-7-7z" />
    </svg>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────
// forwardRef attaches to the ave-container div so App.tsx can measure its
// position for the GSAP open/close transition.

export const ArticleVideoEntry = forwardRef<ArticleVideoEntryHandle, Props>(
  function ArticleVideoEntry({ src, title, fullTitle, onOpenFeed }, ref) {
    const containerRef    = useRef<HTMLDivElement>(null);
    const wrapperRef      = useRef<HTMLDivElement>(null);  // for IntersectionObserver
    const videoRef        = useRef<HTMLVideoElement>(null);

    useImperativeHandle(ref, () => ({
      get container() { return containerRef.current; },
      get video()     { return videoRef.current;     },
    }));
    const openFeedBtnRef  = useRef<HTMLButtonElement>(null);
    const ctaWatchBtnRef  = useRef<HTMLButtonElement>(null);
    const hintFiredRef    = useRef(false);

    const [muted,      setMuted]      = useState(true);
    const [expanded,   setExpanded]   = useState(false);
    const [canPlay,    setCanPlay]    = useState(false);
    const [videoError, setVideoError] = useState(false);
    const [retryKey,   setRetryKey]   = useState(0);
    const [isVisible,  setIsVisible]  = useState(false);
    const [showHint,   setShowHint]   = useState(false);
    const [progress, setProgress] = useState(0); // 0–100

    // ── IntersectionObserver: play at ≥60% visibility ──────────────────────
    useEffect(() => {
      const el = wrapperRef.current;
      if (!el) return;

      const observer = new IntersectionObserver(
        ([entry]) => {
          const visible = entry.intersectionRatio >= 0.6;
          setIsVisible(visible);

          // First-time swipe hint — once per session
          if (visible && !hintFiredRef.current && !sessionStorage.getItem(HINT_SESSION_KEY)) {
            hintFiredRef.current = true;
            sessionStorage.setItem(HINT_SESSION_KEY, '1');
            setShowHint(true);
            setTimeout(() => setShowHint(false), 2200);
          }
        },
        { threshold: [0, 0.6] },
      );

      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    // ── Play / pause driven by visibility ────────────────────────────────────
    useEffect(() => {
      const v = videoRef.current;
      if (!v) return;
      if (isVisible) {
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    }, [isVisible]);

    // ── GSAP button micro-interactions ───────────────────────────────────────
    // Press: scale 0.94 over 0.10 s (power2.out)
    // Release: spring back to 1 over 0.38 s (back.out) — feels premium & tappable
    useEffect(() => {
      const buttons = [openFeedBtnRef.current, ctaWatchBtnRef.current];
      const cleanups: (() => void)[] = [];

      for (const btn of buttons) {
        if (!btn) continue;

        const onPress = () =>
          gsap.to(btn, { scale: 0.94, duration: 0.10, ease: 'power2.out', overwrite: true });

        const onRelease = () =>
          gsap.to(btn, { scale: 1, duration: 0.38, ease: 'back.out(1.7)', overwrite: true });

        btn.addEventListener('mousedown',  onPress);
        btn.addEventListener('touchstart', onPress,   { passive: true });
        btn.addEventListener('mouseup',    onRelease);
        btn.addEventListener('touchend',   onRelease, { passive: true });
        btn.addEventListener('mouseleave', onRelease);

        cleanups.push(() => {
          btn.removeEventListener('mousedown',  onPress);
          btn.removeEventListener('touchstart', onPress);
          btn.removeEventListener('mouseup',    onRelease);
          btn.removeEventListener('touchend',   onRelease);
          btn.removeEventListener('mouseleave', onRelease);
        });
      }

      return () => cleanups.forEach(fn => fn());
    }, []);

    // ── Event helpers ────────────────────────────────────────────────────────

    function toggleMute(e: React.MouseEvent) {
      e.stopPropagation();
      const v = videoRef.current;
      if (!v) return;
      const next = !muted;
      setMuted(next);
      v.muted = next;
    }

    function handleExpandToggle(e: React.MouseEvent) {
      e.stopPropagation();
      setExpanded(prev => !prev);
    }

    function handleRetry(e: React.MouseEvent) {
      e.stopPropagation();
      setVideoError(false);
      setCanPlay(false);
      setRetryKey(k => k + 1);
    }

    // ─────────────────────────────────────────────────────────────────────────
    return (
      <div className="ave-wrapper" ref={wrapperRef}>

        {/* ── Video container — tap anywhere opens feed ── */}
        {/* containerRef (forwarded from App.tsx) is measured for the GSAP transition */}
        <div
          className="ave-container"
          ref={containerRef}
          onClick={onOpenFeed}
          role="button"
          aria-label="Open video feed"
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onOpenFeed(); }}
          tabIndex={0}
        >

          {/* Video element */}
          {!videoError && (
            <video
              key={retryKey}
              ref={videoRef}
              className="ave-video"
              src={src}
              playsInline
              muted        /* always mount muted; toggled imperatively */
              loop
              preload="metadata"
              onCanPlay={() => setCanPlay(true)}
              onError={() => setVideoError(true)}
              onTimeUpdate={e => {
                const v = e.currentTarget;
                if (v.duration) setProgress((v.currentTime / v.duration) * 100);
              }}
            />
          )}

          {/* Shimmer: shown while video is loading */}
          {!videoError && !canPlay && (
            <div className="ave-poster" aria-hidden="true" />
          )}

          {/* Error state */}
          {videoError && (
            <div className="ave-error" aria-live="polite">
              <button
                type="button"
                className="ave-retry-btn"
                onClick={handleRetry}
              >
                ↺ Tap to retry
              </button>
            </div>
          )}

          {/* Swipe hint — first visible session only */}
          {showHint && (
            <div className="ave-hint-overlay" aria-hidden="true">
              <IconArrowUp />
              <span className="ave-hint-text">Swipe for more</span>
            </div>
          )}

          {/* Top gradient: "Don't miss a thing!" + pill ── */}
          <div className="ave-top-overlay">
            <span className="ave-dont-miss">Don't miss a thing!</span>
            <button
              ref={openFeedBtnRef}
              type="button"
              className="ave-open-feed-btn"
              onClick={onOpenFeed}
            >
              Open feed
            </button>
          </div>

          {/* Bottom gradient: title only ── */}
          <div className="ave-bottom-overlay">
            <div className="ave-title-block">
              <p className={`ave-title${expanded ? ' ave-title--expanded' : ''}`}>
                {expanded ? fullTitle : title}
                {' '}
                <button
                  type="button"
                  className="ave-more-btn"
                  onClick={handleExpandToggle}
                >
                  {expanded ? 'Less' : 'More…'}
                </button>
              </p>
            </div>
          </div>

          {/* Progress bar — pinned to very bottom of the video container ── */}
          <div className="ave-progress-bar" aria-hidden="true">
            <div className="ave-progress-fill" style={{ width: `${progress}%` }} />
          </div>

          {/* Sound button — absolutely positioned bottom-right, above all overlays ── */}
          <button
            type="button"
            className="ave-sound-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            style={{
              position: 'absolute',
              bottom: 16,
              right: 16,
              width: 50,
              height: 50,
              background: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 4,
              pointerEvents: 'auto',
              cursor: 'pointer',
              border: 'none',
              outline: 'none',
            }}
          >
              {muted
                ? <VolumeX size={50} color="white" strokeWidth={1.75} aria-hidden />
                : <Volume2 size={50} color="white" strokeWidth={1.75} aria-hidden />}
          </button>

        </div>

        {/* ── Bottom CTA bar ── */}
        <div className="ave-cta-bar" onClick={onOpenFeed} role="button" tabIndex={-1}>
          <span className="ave-cta-ticker" aria-label="For more exciting videos">
            <span className="ave-cta-ticker__inner">
              <span>For more exciting videos&nbsp;&nbsp;&nbsp;&nbsp;</span>
              <span aria-hidden="true">For more exciting videos&nbsp;&nbsp;&nbsp;&nbsp;</span>
            </span>
          </span>
          <button
            ref={ctaWatchBtnRef}
            type="button"
            className="ave-cta-watch-btn"
            onClick={onOpenFeed}
          >
            Watch more
          </button>
        </div>

      </div>
    );
  },
);
