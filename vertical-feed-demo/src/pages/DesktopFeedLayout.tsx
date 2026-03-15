import { useState, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { FeedLayoutProps } from './feedTypes';

/**
 * Desktop feed layout — fixed-slot carousel.
 *
 * ── Slot model ────────────────────────────────────────────────────────────────
 *
 * Every item occupies one of five named slots. Slots have fixed pixel positions
 * (X offset from viewport centre):
 *
 *   far-left  = −567 px    near-left  = −399 px    centre = 0
 *   near-right = +399 px    far-right  = +567 px
 *
 * Items are position:absolute in .dfl-stage (left:50% top:50%) and placed in
 * their slot by an inline transform:
 *   translateX(calc(-50% + Xpx)) translateY(-50%)
 *
 * ── Transition ────────────────────────────────────────────────────────────────
 *
 * ALL visible items animate together — the whole row shifts one slot:
 *   far-left  → exits off-screen
 *   near-left → far-left
 *   center    → near-left   (shrinks 420→138 px)
 *   near-right→ center      (grows  138→420 px)
 *   far-right → near-right
 *   entering  → far-right   (appears at edge from off-screen)
 *
 * Every rendered card gets the same inline transition (300 ms cinematic ease).
 * The two swap cards also animate width/height (active↔preview); all other
 * cards keep the same size so the w/h transition is a no-op for them.
 *
 * ── State machine ─────────────────────────────────────────────────────────────
 *   handleNavigate(target)
 *     → set isTransitioning=true, direction, pendingTarget
 *     → getDisplayOffset returns (i − pendingTarget) for ALL items
 *     → CSS transition runs (300 ms)
 *     → setTimeout(300): onNavigate(target), clear state
 * ──────────────────────────────────────────────────────────────────────────────
 */

// ─── Slot geometry ────────────────────────────────────────────────────────────
const ACTIVE_W  = 420;
const PREVIEW_W = 138;
const ARROW_W   = 60;
const GAP       = 30;

// Centres of the near and far preview slots (pixels from viewport centre).
// near = active_half + gap + arrow + gap + preview_half
const NEAR_X = ACTIVE_W / 2 + GAP + ARROW_W + GAP + PREVIEW_W / 2; // 399
// far  = near_centre + preview_half + gap + preview_half
const FAR_X  = NEAR_X + PREVIEW_W / 2 + GAP + PREVIEW_W / 2;       // 567

// Duration must match the inline transition applied to the two animating cards.
const ANIM_MS = 300;

// Cinematic easing: confident initial velocity that decelerates to a precise,
// effortless stop — no bounce, no overshoot. Used by premium media carousels.
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

type NavDir = 'next' | 'prev';

// ─── Slot-position style ──────────────────────────────────────────────────────
function getSlotStyle(offset: number): CSSProperties {
  const abs  = Math.abs(offset);
  const sign = offset > 0 ? 1 : offset < 0 ? -1 : 0;

  let x: number, opacity: number, zIndex: number;

  if      (abs === 0) { x = 0;                opacity = 1;    zIndex = 3; }
  else if (abs === 1) { x = sign * NEAR_X;    opacity = 0.85; zIndex = 2; }
  else if (abs === 2) { x = sign * FAR_X;     opacity = 0.55; zIndex = 1; }
  else                { x = sign * (FAR_X + 200); opacity = 0; zIndex = 0; }

  return {
    transform:     `translateX(calc(-50% + ${x}px)) translateY(-50%)`,
    opacity,
    zIndex,
    pointerEvents: abs <= 2 ? 'auto' : 'none',
  };
}

// ─── Component ────────────────────────────────────────────────────────────────
export function DesktopFeedLayout({
  feedItems,
  visibleIndex,
  onNavigate,
  onClose,
  renderSlide,
  rootRef,
  scrollRef,
  slideRefs,
}: FeedLayoutProps) {
  const activeIndex = visibleIndex;
  const activeItem  = feedItems[activeIndex];

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [direction,       setDirection]       = useState<NavDir | null>(null);
  const [pendingTarget,   setPendingTarget]   = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cancel any pending commit on unmount.
  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
  }, []);

  // ── Navigation handler ──────────────────────────────────────────────────────
  // Block all arrow-driven navigation while the active item is an ad.
  // The only way to leave an ad is via the Skip Ad button or natural ad end,
  // both of which call onNavigate directly (bypassing handleNavigate).
  const activeIsAd = feedItems[activeIndex]?.type === 'ad';

  function handleNavigate(target: number) {
    if (isTransitioning || activeIsAd) return;

    const dir: NavDir = target > activeIndex ? 'next' : 'prev';
    setDirection(dir);
    setPendingTarget(target);
    setIsTransitioning(true);

    // After the CSS transition completes, commit the new activeIndex.
    // FeedSlide uses visibleIndex to autoplay/pause, so playback changes here.
    timerRef.current = setTimeout(() => {
      onNavigate(target);
      setIsTransitioning(false);
      setDirection(null);
      setPendingTarget(null);
      timerRef.current = null;
    }, ANIM_MS);
  }

  // ── Slot offset override ────────────────────────────────────────────────────
  // During a transition every rendered item is given its TARGET slot offset
  // (offset from pendingTarget, not activeIndex). CSS transition animates each
  // item from its current resting transform to the new one simultaneously.
  // Non-transitioning renders use the natural offset from activeIndex.
  function getDisplayOffset(i: number): number {
    if (!isTransitioning) return i - activeIndex;
    // All items shift together toward their post-commit positions.
    return i - pendingTarget!;
  }

  // ── Size class ──────────────────────────────────────────────────────────────
  // Use pendingTarget (if set) to determine which item acts as active-sized,
  // so the size transition starts at T=0 alongside the position transition.
  const visualActiveIdx = pendingTarget ?? activeIndex;

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="feed-page feed-page--desktop" ref={rootRef}>

      {/* ── Blurred backdrop ── */}
      <div className="dfl-backdrop" aria-hidden="true">
        {activeItem && (
          <video
            key={activeItem.src}
            className="dfl-backdrop-video"
            src={activeItem.src}
            autoPlay muted loop playsInline preload="auto"
          />
        )}
      </div>
      <div className="dfl-backdrop-overlay" aria-hidden="true" />

      {/* ── Close button ── */}
      <button
        type="button"
        className="dfl-close"
        onClick={onClose}
        aria-label="Close feed"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {/* ── Stage: items + arrows, all absolutely positioned ── */}
      <div className="dfl-stage">

        {/* Ghost scroll container — FeedPage's scrollRef / IntersectionObserver. */}
        <div ref={scrollRef} className="dfl-scroll-ghost" aria-hidden="true">
          {feedItems.map((item, i) => (
            <div key={item.id} data-feed-id={item.id} ref={el => { slideRefs.current[i] = el; }} />
          ))}
        </div>

        {/* ── Carousel items ─────────────────────────────────────────────── */}
        {feedItems.map((item, i) => {
          const naturalOffset = i - activeIndex;
          // Also render the item that will enter as the new far preview —
          // it was one slot outside the window and is now entering from the edge.
          const targetOffset  = isTransitioning && pendingTarget !== null ? i - pendingTarget : naturalOffset;
          if (Math.abs(naturalOffset) > 2 && Math.abs(targetOffset) > 2) return null;

          const displayOffset = getDisplayOffset(i);
          const isActive      = i === visualActiveIdx;

          // Every rendered item animates to its target slot simultaneously —
          // far previews shift, not just the two swap cards.
          const slotStyle     = getSlotStyle(displayOffset);
          const cardStyle: CSSProperties = {
            ...slotStyle,
            transition: isTransitioning
              ? `transform ${ANIM_MS}ms ${EASE}, width ${ANIM_MS}ms ${EASE}, height ${ANIM_MS}ms ${EASE}, opacity ${ANIM_MS}ms ${EASE}`
              : 'none',
          };

          return (
            <div
              key={item.id}
              className={`dfl-ci ${isActive ? 'dfl-ci--active' : 'dfl-ci--preview'}`}
              style={cardStyle}
            >
              <div className="dfl-ci-inner">
                {renderSlide(item, i)}

                {!isActive && (
                  <div className="dfl-ci-overlay" aria-hidden="true">
                    {naturalOffset === 1 && !isTransitioning && (
                      <span className="dfl-ci-badge">Up Next</span>
                    )}
                    <p className="dfl-ci-overlay-title">{item.title}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* ── Navigation arrows (absolutely positioned by CSS) ── */}
        <button
          type="button"
          className="dfl-nav dfl-nav--prev"
          aria-label="Previous video"
          disabled={activeIndex === 0 || isTransitioning || activeIsAd}
          onClick={() => handleNavigate(activeIndex - 1)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          className="dfl-nav dfl-nav--next"
          aria-label="Next video"
          disabled={activeIndex >= feedItems.length - 1 || isTransitioning || activeIsAd}
          onClick={() => handleNavigate(activeIndex + 1)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

      </div>{/* end .dfl-stage */}

    </div>
  );
}
