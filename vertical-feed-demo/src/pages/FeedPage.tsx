import { useRef, useEffect, useState, forwardRef } from 'react';
import { Volume2, VolumeX, Forward, Play, Pause } from 'lucide-react';
import '../feed.css';
import { SwipeHintOverlay } from '../components/SwipeHintOverlay';
import type { FeedItem, ManifestEntry, Orientation } from './feedTypes';
import { MobileFeedLayout } from './MobileFeedLayout';
import { DesktopFeedLayout } from './DesktopFeedLayout';

// Re-export Orientation so other files that used to import it from here still work.
export type { Orientation };

// ─── Viewport hook ────────────────────────────────────────────────────────────
// Returns true when the viewport is at least `breakpoint` pixels wide.
// Subscribes to a MediaQueryList so it reacts to window resizes without polling.
const DESKTOP_BREAKPOINT = 1024;

function useIsDesktop(breakpoint = DESKTOP_BREAKPOINT): boolean {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= breakpoint,
  );

  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${breakpoint}px)`);
    // Sync immediately in case the initial snapshot was stale
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [breakpoint]);

  return isDesktop;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function toFeedItem(entry: ManifestEntry, index: number): FeedItem {
  const filename = entry.src.split('/').pop()!;
  const name     = filename.replace('.mp4', '');
  const label    = entry.orientation === 'horizontal' ? 'Horizontal' : 'Vertical';
  return {
    id:          String(index + 1),
    src:         entry.src,
    orientation: entry.orientation,
    type:        entry.type,
    publisher:   'Publisher',
    title:       `${label} clip — ${name}`,
    fullTitle:   `${label} clip — ${name}. Swipe up to see the next one.`,
  };
}

// Insert one ad after every 3 content videos, cycling through available ads.
// Content items in the manifest define the order; ad placement is computed here.
function interleaveAds(items: FeedItem[]): FeedItem[] {
  const content = items.filter(item => item.type !== 'ad');
  const ads     = items.filter(item => item.type === 'ad');
  if (ads.length === 0) return content;

  const result: FeedItem[] = [];
  let adIndex = 0;
  for (let i = 0; i < content.length; i++) {
    result.push(content[i]);
    if ((i + 1) % 3 === 0) {
      result.push(ads[adIndex % ads.length]);
      adIndex++;
    }
  }
  // Re-assign sequential IDs so the IntersectionObserver lookups stay correct
  return result.map((item, idx) => ({ ...item, id: String(idx + 1) }));
}

function formatTime(s: number): string {
  if (!isFinite(s) || s < 0) return '0:00';
  const m   = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

// ─── FeedSlide ────────────────────────────────────────────────────────────────
interface FeedSlideProps {
  item: FeedItem;
  index: number;
  visibleIndex: number;
  getSlideEl: () => HTMLElement | null;
  onVideoEnd: () => void;
}

function FeedSlide({ item, index, visibleIndex, getSlideEl: _getSlideEl, onVideoEnd }: FeedSlideProps) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const bgRef     = useRef<HTMLVideoElement>(null);
  const fillRef   = useRef<HTMLDivElement>(null);
  const rafRef    = useRef<number>(0);

  const isVisible  = index === visibleIndex;
  const isAdjacent = Math.abs(index - visibleIndex) === 1;
  const preload    = isVisible || isAdjacent ? 'auto' : 'metadata';

  const [muted,      setMutedState]  = useState(true);
  const [expanded,   setExpanded]    = useState(false);
  const [canPlay,    setCanPlay]     = useState(false);
  const [videoError, setVideoError]  = useState(false);

  // Play / pause imperatively; also sync muted property on the element
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted; // React's `muted` prop is broken for dynamic changes
    if (isVisible) {
      v.play().catch(() => {});
      bgRef.current?.play().catch(() => {});
    } else {
      v.pause();
      bgRef.current?.pause();
    }
  }, [isVisible, muted]);

  function toggleMute() {
    const next = !muted;
    setMutedState(next);
    const v = videoRef.current;
    if (v) v.muted = next;
  }

  // RAF progress bar — direct DOM write, zero React re-renders
  useEffect(() => {
    if (!isVisible) {
      cancelAnimationFrame(rafRef.current);
      if (fillRef.current) fillRef.current.style.width = '0%';
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    const tick = () => {
      if (fillRef.current && v.duration && isFinite(v.duration)) {
        fillRef.current.style.width = `${(v.currentTime / v.duration) * 100}%`;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isVisible]);

  const showPoster = !canPlay || videoError;

  return (
    <>
      <div className={`feed-video-wrap orientation-${item.orientation}`}>
        {item.orientation === 'horizontal' && (
          <div className="feed-video-bg" aria-hidden="true">
            <video ref={bgRef} src={item.src} muted loop playsInline preload={preload} />
          </div>
        )}
        {!videoError && (
          <video
            ref={videoRef}
            className="feed-video-el"
            src={item.src}
            playsInline
            muted
            preload={preload}
            onCanPlay={() => setCanPlay(true)}
            onError={() => setVideoError(true)}
            onEnded={onVideoEnd}
            data-loaded={canPlay ? 'true' : undefined}
          />
        )}
        {showPoster && <div className="feed-poster" aria-hidden="true" />}
      </div>

      <div className="feed-progress-bar">
        <div ref={fillRef} className="feed-progress-fill" style={{ width: '0%' }} />
      </div>

      <div className="feed-metadata">
        <div className="feed-metadata-title-row">
          <div className="feed-title-block">
            <p className={`feed-title${expanded ? ' expanded' : ''}`}>
              {expanded ? item.fullTitle : item.title}
              {' '}
              <button type="button" className="feed-more-btn" onClick={() => setExpanded(e => !e)}>
                {expanded ? 'Less' : 'More...'}
              </button>
            </p>
          </div>
          <div className="feed-icon-col">
            <button type="button" className="feed-icon-btn" aria-label="Share">
              <Forward size={40} color="#fff" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="feed-icon-btn"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted
                ? <VolumeX size={40} color="#fff" strokeWidth={1.75} />
                : <Volume2 size={40} color="#fff" strokeWidth={1.75} />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── AdSlide ──────────────────────────────────────────────────────────────────
interface AdSlideProps {
  item: FeedItem;
  index: number;
  visibleIndex: number;
  onSkip: () => void;
}

function AdSlide({ item, index, visibleIndex, onSkip }: AdSlideProps) {
  const videoRef   = useRef<HTMLVideoElement>(null);
  const fillRef    = useRef<HTMLDivElement>(null);
  const curTimeRef = useRef<HTMLSpanElement>(null);
  const rafRef     = useRef<number>(0);

  const isVisible = index === visibleIndex;
  // Widen preload to 2 items ahead for ads — ad files are larger and need
  // more warmup time than standard portrait clips.
  const preload   = Math.abs(index - visibleIndex) <= 2 ? 'auto' : 'metadata';

  const [muted,       setMuted]       = useState(true);
  const [paused,      setPaused]      = useState(false);
  const [canPlay,     setCanPlay]     = useState(false);
  const [videoError,  setVideoError]  = useState(false);
  const [duration,    setDuration]    = useState(0);
  const [skipVisible, setSkipVisible] = useState(false);

  // Play / pause on visibility change; reset skip gate when leaving view
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    if (isVisible) {
      // Do NOT seek to 0 — seeking stalls play() until a keyframe is decoded.
      v.play().catch(() => {});
    } else {
      v.pause();
      setSkipVisible(false); // hide Skip Ad so it re-gates on next view
    }
  }, [isVisible, muted]);

  // RAF: imperatively update progress bar + current-time label
  useEffect(() => {
    if (!isVisible) {
      cancelAnimationFrame(rafRef.current);
      if (fillRef.current)    fillRef.current.style.width = '0%';
      if (curTimeRef.current) curTimeRef.current.textContent = '0:00';
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    const tick = () => {
      if (v.duration && isFinite(v.duration)) {
        if (fillRef.current)
          fillRef.current.style.width = `${(v.currentTime / v.duration) * 100}%`;
        if (curTimeRef.current)
          curTimeRef.current.textContent = formatTime(v.currentTime);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isVisible]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    const v = videoRef.current;
    if (v) v.muted = next;
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); } else { v.pause(); }
  }

  const showPoster = !canPlay || videoError;

  return (
    <>
      <div className="feed-video-wrap feed-video-wrap--ad">
        {!videoError && (
          <video
            ref={videoRef}
            className="feed-video-el"
            src={item.src}
            playsInline
            muted
            preload={preload}
            onCanPlay={() => setCanPlay(true)}
            onError={() => setVideoError(true)}
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onEnded={() => { setPaused(true); onSkip(); }}
            onTimeUpdate={e => {
              if (!skipVisible && (e.target as HTMLVideoElement).currentTime >= 7) {
                setSkipVisible(true);
              }
            }}
            onLoadedMetadata={e => setDuration((e.target as HTMLVideoElement).duration)}
            data-loaded={canPlay ? 'true' : undefined}
          />
        )}
        {showPoster && <div className="feed-poster" aria-hidden="true" />}
      </div>

      <div className="feed-ad-sponsored">Sponsored</div>

      <div className="feed-ad-bottom">
        <div className="feed-ad-controls">
          <div className="feed-ad-controls-left">
            <button type="button" className="feed-icon-btn" onClick={togglePlay} aria-label={paused ? 'Play' : 'Pause'}>
              {paused
                ? <Play  size={26} color="#fff" strokeWidth={1.75} />
                : <Pause size={26} color="#fff" strokeWidth={1.75} />}
            </button>
            <button type="button" className="feed-icon-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
              {muted
                ? <VolumeX size={26} color="#fff" strokeWidth={1.75} />
                : <Volume2 size={26} color="#fff" strokeWidth={1.75} />}
            </button>
            <span className="feed-ad-time">
              <span ref={curTimeRef}>0:00</span>
              {' / '}
              {formatTime(duration)}
            </span>
          </div>

          {skipVisible && (
            <button type="button" className="feed-ad-skip" onClick={onSkip}>
              Skip Ad
            </button>
          )}
        </div>
      </div>

      <div className="feed-progress-bar">
        <div ref={fillRef} className="feed-progress-fill feed-progress-fill--ad" style={{ width: '0%' }} />
      </div>
    </>
  );
}

// ─── FeedPage (controller) ────────────────────────────────────────────────────
// forwardRef exposes the root .feed-page div to App.tsx so the GSAP transition
// can read/write its opacity without React knowing.
export const FeedPage = forwardRef<HTMLDivElement, { onClose: () => void; transitionDone?: boolean }>(
function FeedPage({ onClose, transitionDone }, rootRef) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [feedItems,      setFeedItems]      = useState<FeedItem[]>([]);
  const [visibleIndex,   setVisibleIndex]   = useState(0);
  const [showHint,       setShowHint]       = useState(false);
  const isDesktop = useIsDesktop();

  // ── Manifest fetch ──────────────────────────────────────────────────────────
  useEffect(() => {
    fetch('/videos/manifest.json')
      .then(r => {
        if (!r.ok) throw new Error(`manifest fetch failed: ${r.status} ${r.statusText}`);
        return r.json();
      })
      .then((data: ManifestEntry[]) => {
        if (!Array.isArray(data) || data.length === 0) {
          console.warn('[feed] manifest is empty or not an array');
          return;
        }
        setFeedItems(interleaveAds(data.map(toFeedItem)));
      })
      .catch(err => console.error('[feed] failed to load manifest', err));
  }, []);

  // ── Ad scroll lock ──────────────────────────────────────────────────────────
  // Three complementary mechanisms cover every scroll path:
  //   1. touch-action: none  — tells the browser not to interpret touch as scroll
  //   2. wheel listener       — preventDefault() kills trackpad / mouse-wheel scroll
  //   3. touchmove listener  — belt-and-suspenders on top of touch-action
  //
  // Deliberately avoids overflow:hidden because setting it while a CSS snap
  // animation is in progress interrupts the animation and causes a visible jump.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const isAd = feedItems[visibleIndex]?.type === 'ad';

    if (!isAd) {
      container.style.touchAction = '';
      return;
    }

    container.style.touchAction = 'none';
    const blockScroll = (e: Event) => { e.preventDefault(); };
    container.addEventListener('wheel',     blockScroll, { passive: false });
    container.addEventListener('touchmove', blockScroll, { passive: false });

    return () => {
      container.removeEventListener('wheel',     blockScroll);
      container.removeEventListener('touchmove', blockScroll);
      container.style.touchAction = '';
    };
  }, [visibleIndex, feedItems]);

  // ── Body scroll lock ────────────────────────────────────────────────────────
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // ── Hint: show after open transition completes ──────────────────────────────
  useEffect(() => {
    if (transitionDone) setShowHint(true);
  }, [transitionDone]);

  // ── IntersectionObserver ────────────────────────────────────────────────────
  // Re-runs after feedItems loads so the observer sees the rendered slides.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !feedItems.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let best: IntersectionObserverEntry | null = null;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          if (!best || e.intersectionRatio > best.intersectionRatio) best = e;
        }
        if (!best) return;
        const id = (best.target as HTMLElement).getAttribute('data-feed-id');
        const i  = feedItems.findIndex(item => item.id === id);
        if (i >= 0) setVisibleIndex(i);
      },
      { threshold: 0.5, root: el },
    );

    const slides = el.querySelectorAll('[data-feed-id]');
    slides.forEach(s => observer.observe(s));
    return () => observer.disconnect();
  }, [feedItems]);

  // ── Programmatic scroll to next slide ──────────────────────────────────────
  function scrollToNext(currentIndex: number) {
    const next = currentIndex + 1;
    if (next >= feedItems.length) return;
    if (isDesktop) {
      // On desktop the snap-scroll container is a ghost div — navigate
      // directly so the carousel transitions smoothly.
      setVisibleIndex(next);
      return;
    }
    const container = scrollRef.current;
    if (!container) return;
    // scrollTo() is programmatic — unaffected by touch-action or wheel listeners.
    // Clear touch-action early so the next content slide is fully unlocked.
    container.style.touchAction = '';
    container.scrollTo({ top: next * container.clientHeight, behavior: 'smooth' });
  }

  // ── Slide renderer (injected into layout via renderSlide prop) ──────────────
  // Keeping FeedSlide / AdSlide here means all player logic stays in one file.
  function renderSlide(item: FeedItem, i: number) {
    if (item.type === 'ad') {
      return (
        <AdSlide
          item={item}
          index={i}
          visibleIndex={visibleIndex}
          onSkip={() => scrollToNext(i)}
        />
      );
    }
    return (
      <FeedSlide
        item={item}
        index={i}
        visibleIndex={visibleIndex}
        getSlideEl={() => slideRefs.current[i] ?? null}
        onVideoEnd={() => scrollToNext(i)}
      />
    );
  }

  // ── Layout selection ────────────────────────────────────────────────────────
  const layoutProps = {
    feedItems,
    visibleIndex,
    showHint,
    onHintDone: () => setShowHint(false),
    onClose,
    onNavigate: (i: number) => setVisibleIndex(i),
    renderSlide,
    rootRef,
    scrollRef,
    slideRefs,
  };

  return isDesktop
    ? <DesktopFeedLayout {...layoutProps} />
    : <MobileFeedLayout  {...layoutProps} />;
});
