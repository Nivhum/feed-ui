import type { FeedLayoutProps } from './feedTypes';
import { SwipeHintOverlay } from '../components/SwipeHintOverlay';

/**
 * Mobile feed layout — full-screen vertical snap scroll.
 * This is intentionally a pure presentation component: no state, no effects,
 * no refs created here. All behavior lives in FeedPage (the controller).
 */
export function MobileFeedLayout({
  feedItems,
  visibleIndex: _visibleIndex,
  showHint,
  onHintDone,
  onClose,
  onNavigate: _onNavigate,   // mobile navigation is driven by scroll; unused here
  renderSlide,
  rootRef,
  scrollRef,
  slideRefs,
}: FeedLayoutProps) {
  return (
    <div className="feed-page" ref={rootRef}>
      {/* ── top bar ── */}
      <div className="feed-top-bar">
        <span className="feed-logo">Feed</span>
        <button type="button" className="feed-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>

      {/* ── scrollable slide stack ── */}
      <div className="feed-scroll" ref={scrollRef}>
        {feedItems.length === 0 && (
          <div className="feed-empty">No videos loaded</div>
        )}
        {feedItems.map((item, i) => (
          <div
            key={item.id}
            ref={el => { slideRefs.current[i] = el; }}
            className={`feed-slide${item.type === 'ad' ? ' feed-slide--ad' : ''}`}
            data-feed-id={item.id}
          >
            {/* Swipe hint lives inside slide 0 so it scrolls away naturally */}
            {i === 0 && (
              <SwipeHintOverlay visible={showHint} onDone={onHintDone} />
            )}
            {renderSlide(item, i)}
          </div>
        ))}
      </div>
    </div>
  );
}
