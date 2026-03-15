import type React from 'react';

export type Orientation = 'vertical' | 'horizontal';

export interface FeedItem {
  id: string;
  src: string;
  orientation: Orientation;
  type?: 'ad';
  publisher: string;
  title: string;
  fullTitle: string;
}

export interface ManifestEntry {
  src: string;
  orientation: Orientation;
  type?: 'ad';
}

/**
 * Props that every feed layout variant must accept.
 * The controller (FeedPage) owns all state and logic; layouts are pure
 * presentation. Adding a new layout means implementing this interface.
 */
export interface FeedLayoutProps {
  feedItems: FeedItem[];
  visibleIndex: number;
  showHint: boolean;
  onHintDone: () => void;
  onClose: () => void;
  /**
   * Jump directly to a specific feed index.
   * Mobile: no-op (navigation driven by scroll + IntersectionObserver).
   * Desktop: primary navigation mechanism for the horizontal carousel.
   */
  onNavigate: (index: number) => void;
  /**
   * Controller-provided render function for each slide. Keeps FeedSlide and
   * AdSlide inside FeedPage so all player logic stays in one place.
   */
  renderSlide: (item: FeedItem, index: number) => React.ReactNode;
  /** Forwarded ref that points at the layout root div (used by GSAP). */
  rootRef: React.ForwardedRef<HTMLDivElement>;
  /** Ref to the scrollable container (used by IntersectionObserver + scroll lock). */
  scrollRef: React.RefObject<HTMLDivElement>;
  /** Per-slide element refs (used by getSlideEl inside FeedSlide). */
  slideRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
}
