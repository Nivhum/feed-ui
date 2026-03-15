import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { ArticlePage } from '../pages/ArticlePage';
import { FeedPage } from '../pages/FeedPage';
import {
  openFeedTransition,
  closeFeedTransition,
  prefersReducedMotion,
} from '../animations/feedTransition';
import type { ArticleVideoEntryHandle } from '../pages/ArticleVideoEntry';

// Must match DESKTOP_BREAKPOINT in FeedPage.tsx
const DESKTOP_BREAKPOINT = 1024;

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= DESKTOP_BREAKPOINT,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT}px)`);
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
}

export function App() {
  const [feedOpen,           setFeedOpen]           = useState(false);
  const [feedTransitionDone, setFeedTransitionDone] = useState(false);

  const isDesktop = useIsDesktop();

  const phoneShellRef = useRef<HTMLDivElement>(null);
  const widgetRef     = useRef<ArticleVideoEntryHandle>(null);
  const overlayRef    = useRef<HTMLDivElement>(null);

  // ── Prevent opacity flash before GSAP (mobile only) ──────────────────────
  useLayoutEffect(() => {
    if (isDesktop) return;
    if (feedOpen && overlayRef.current && !prefersReducedMotion()) {
      overlayRef.current.style.opacity = '0';
    }
  }, [feedOpen, isDesktop]);

  // ── Open animation ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!feedOpen) {
      setFeedTransitionDone(false);
      return;
    }
    if (isDesktop) {
      setFeedTransitionDone(true);
      return;
    }
    if (widgetRef.current?.container && overlayRef.current) {
      openFeedTransition(
        widgetRef.current.container,
        widgetRef.current.video ?? null,
        overlayRef.current,
        phoneShellRef.current,
        () => setFeedTransitionDone(true),
      );
    }
  }, [feedOpen, isDesktop]);

  function handleOpenFeed() {
    if (feedOpen) return;
    setFeedOpen(true);
  }

  function handleCloseFeed() {
    if (isDesktop) {
      setFeedOpen(false);
      return;
    }
    closeFeedTransition(
      widgetRef.current?.container ?? null,
      widgetRef.current?.video     ?? null,
      overlayRef.current,
      phoneShellRef.current,
      () => setFeedOpen(false),
    );
  }

  // ── Desktop render ────────────────────────────────────────────────────────
  // ArticlePage rendered without the phone shell so it can expand to full
  // viewport width and use its own desktop layout (two-column article page).
  // FeedPage uses position:fixed (.feed-page--desktop) so it covers the
  // full viewport when open, with no dependency on a shell container.
  if (isDesktop) {
    return (
      <>
        <ArticlePage
          onOpenFeed={handleOpenFeed}
          scrollLocked={feedOpen}
          videoWidgetRef={widgetRef}
        />
        {feedOpen && (
          <FeedPage
            ref={overlayRef}
            onClose={handleCloseFeed}
            transitionDone={feedTransitionDone}
          />
        )}
      </>
    );
  }

  // ── Mobile render (unchanged) ─────────────────────────────────────────────
  return (
    <div className="phone-viewport">
      <div className="phone-shell" ref={phoneShellRef}>

        <ArticlePage
          onOpenFeed={handleOpenFeed}
          scrollLocked={feedOpen}
          videoWidgetRef={widgetRef}
        />

        {feedOpen && (
          <FeedPage
            ref={overlayRef}
            onClose={handleCloseFeed}
            transitionDone={feedTransitionDone}
          />
        )}

      </div>
    </div>
  );
}
