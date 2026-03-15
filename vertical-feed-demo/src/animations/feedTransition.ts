/**
 * feedTransition.ts
 * GSAP-powered expand/collapse between the embedded ArticleVideoEntry widget
 * and the FeedOverlay. The transition layer is appended to document.body
 * (position: fixed) so it can travel across the phone shell boundary.
 *
 * ── Tuning guide ──────────────────────────────────────────────────────────
 *   OPEN_DURATION   – how long the expand takes          (default 0.42 s)
 *   OPEN_EASE       – expand easing curve                (default power3.out)
 *   FADEIN_DURATION – overlay fade-in after expand       (default 0.18 s)
 *   CLOSE_DURATION  – how long the collapse takes        (default 0.38 s)
 *   CLOSE_EASE      – collapse easing curve              (default power3.in)
 *   SHELL_RADIUS    – phone shell border-radius (px)     (default 40)
 *   WIDGET_RADIUS   – ave-container border-radius (px)   (default 14)
 * ──────────────────────────────────────────────────────────────────────────
 */

import gsap from 'gsap';

const OPEN_DURATION   = 0.42;
const OPEN_EASE       = 'power3.out';
const FADEIN_DURATION = 0.18;
const CLOSE_DURATION  = 0.45;
const CLOSE_EASE      = 'power3.inOut';
const SHELL_RADIUS    = 40;   // matches .phone-shell border-radius
const WIDGET_RADIUS   = 14;   // matches .ave-container border-radius

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

// ─── Open ─────────────────────────────────────────────────────────────────────

/**
 * Expand from the embedded widget rect → the phone-shell rect using the LIVE
 * video element as the transition surface — zero black flash.
 *
 * Strategy:
 *  1. Reparent the playing <video> into a fixed-position portal that sits
 *     exactly over the widget.  The portal clips via overflow:hidden so the
 *     border-radius morphs cleanly.
 *  2. Animate the portal (containing the live video) to fullscreen.
 *  3. After the flip, drop the portal's z-index below feed-page (10) so the
 *     real feed can cross-fade in on top.
 *  4. Sync FeedPage slide-0 currentTime to remove the frame discontinuity.
 *  5. After cross-fade: return video to its original DOM slot, remove portal.
 *
 * @param widgetEl  The ave-container div (source of the expansion)
 * @param videoEl   The <video> inside the widget (may be null)
 * @param overlayEl The feed-page div (already in DOM at opacity 0)
 * @param shellEl   The phone-shell div (defines the "fullscreen" bounds)
 */
export function openFeedTransition(
  widgetEl: HTMLElement,
  videoEl:  HTMLVideoElement | null,
  overlayEl: HTMLElement,
  shellEl:  HTMLElement | null,
  onTransitionDone?: () => void,
): void {
  gsap.set(overlayEl, { opacity: 0 });

  if (prefersReducedMotion()) {
    gsap.set(overlayEl, { opacity: 1 });
    return;
  }

  // Keep video playing and GPU-composited for the animation
  if (videoEl) {
    videoEl.muted      = true;
    videoEl.playsInline = true;
    videoEl.play().catch(() => {});
  }

  const from = widgetEl.getBoundingClientRect();
  const to   = shellEl
    ? shellEl.getBoundingClientRect()
    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };

  // Portal: transparent background — the live video fills it, no dark flash.
  // pointer-events: none is critical: even if the portal is not removed in time,
  // it must never intercept clicks destined for feed-page.
  const portal = document.createElement('div');
  Object.assign(portal.style, {
    position:      'fixed',
    top:           '0',
    left:          '0',
    overflow:      'hidden',
    zIndex:        '9998',  // above feed-page (z-index: 10) during the flip
    pointerEvents: 'none',  // MUST be none — never steal events
    background:    '#000',  // fallback only if first video frame not decoded
  });
  document.body.appendChild(portal);

  // Safety net: force-remove the portal after a generous deadline even if the
  // animation chain fails or throws.  Prevents an invisible div from leaking.
  const safetyTimer = setTimeout(() => {
    if (portal.isConnected) {
      returnVideo();
      portal.remove();
    }
  }, (OPEN_DURATION + FADEIN_DURATION) * 1000 + 500);

  // Save video's current DOM slot so we can restore it after the transition
  const videoParent  = videoEl?.parentElement ?? null;
  const nextSibling  = videoEl?.nextSibling   ?? null;

  // Move the live video into the portal — its CSS (position:absolute;inset:0)
  // already makes it fill whatever positioned ancestor it's inside.
  if (videoEl) portal.appendChild(videoEl);

  // Helper: return the video to its original widget slot and reset GPU hints.
  // Using try-finally so portal.remove() ALWAYS runs even if insertBefore throws
  // (e.g. stale nextSibling reference after a React reconciliation).
  function returnVideo() {
    if (!videoEl || !videoParent) return;
    try {
      // Validate the reference node is still a child before using it
      if (nextSibling && videoParent.contains(nextSibling as Node)) {
        videoParent.insertBefore(videoEl, nextSibling as Node);
      } else {
        videoParent.appendChild(videoEl);
      }
    } catch {
      try { videoParent.appendChild(videoEl); } catch { /* detached — give up */ }
    } finally {
      // Remove will-change so the GPU layer resets its bounds on Safari/iOS.
      // Without this, the compositor can retain a fullscreen hit-test region
      // for the video element even after it's back inside the small widget,
      // making every click in the feed-page area miss its target.
      videoEl.style.willChange = 'auto';
      // Force a layout tick so the browser repaints the video at widget bounds
      void videoEl.getBoundingClientRect();
      // Restore normal compositing hint after one frame
      requestAnimationFrame(() => { videoEl.style.willChange = ''; });
    }
  }

  // Position portal exactly over the widget
  gsap.set(portal, {
    x:            from.left,
    y:            from.top,
    width:        from.width,
    height:       from.height,
    borderRadius: WIDGET_RADIUS,
  });

  // Expand portal (with live video) to phone-shell bounds
  gsap.to(portal, {
    x:            to.left,
    y:            to.top,
    width:        to.width,
    height:       to.height,
    borderRadius: SHELL_RADIUS,
    duration:     OPEN_DURATION,
    ease:         OPEN_EASE,
    onComplete() {
      // Drop portal below feed-page so the real feed can fade in on top.
      // (.phone-shell has no stacking context, so z-index values are in the
      // root context: portal needs to be < 10 to let feed-page win.)
      portal.style.zIndex = '9';

      // Sync FeedPage's first slide to the current playback position so the
      // crossfade is frame-accurate rather than jumping back to t=0.
      if (videoEl) {
        const slide0Video = overlayEl.querySelector(
          '.feed-slide:first-child .feed-video-el',
        ) as HTMLVideoElement | null;
        if (slide0Video && slide0Video.readyState >= 2) {
          try { slide0Video.currentTime = videoEl.currentTime; } catch { /* ok */ }
          slide0Video.play().catch(() => {});
        }
      }

      // Cross-fade: real feed fades in above the portal
      gsap.to(overlayEl, {
        opacity:  1,
        duration: FADEIN_DURATION,
        ease:     'none',
        onComplete() {
          clearTimeout(safetyTimer);
          returnVideo();
          portal.remove();
          onTransitionDone?.();

          // ── Pointer-event debug logger ──────────────────────────────────
          // Logs which element receives the next 10 pointer-downs so you can
          // confirm nothing is intercepting events.  Remove once verified.
          let debugCount = 0;
          const debugListener = (e: Event) => {
            console.log('[pointer-debug]', e.target);
            if (++debugCount >= 10) {
              document.removeEventListener('pointerdown', debugListener, true);
            }
          };
          document.addEventListener('pointerdown', debugListener, true);
          // ────────────────────────────────────────────────────────────────
        },
      });
    },
  });
}

// ─── Close ────────────────────────────────────────────────────────────────────

/**
 * Mirror of openFeedTransition: the SAME article <video> element shrinks back
 * into the embedded widget — zero black frame, no re-mount.
 *
 * Strategy:
 *  1. Sync article video currentTime to FeedPage slide-0 so the frame is
 *     continuous across the handoff.
 *  2. Hide feed-page immediately (portal covers it at z-index 9998).
 *  3. Reparent the article <video> into a fixed portal placed at fullscreen.
 *  4. Animate the portal (with live video) from shell → widget bounds.
 *  5. onComplete: return video to widget, remove portal, call onComplete()
 *     which unmounts FeedPage.
 *
 * @param widgetEl    The ave-container div (shrink destination)
 * @param videoEl     The article <video> element — same node used in open
 * @param overlayEl   The feed-page div
 * @param shellEl     The phone-shell div (starting fullscreen bounds)
 * @param onComplete  Called after animation — use to unmount FeedPage
 */
export function closeFeedTransition(
  widgetEl:  HTMLElement     | null,
  videoEl:   HTMLVideoElement | null,
  overlayEl: HTMLElement     | null,
  shellEl:   HTMLElement     | null,
  onComplete: () => void,
): void {
  if (prefersReducedMotion() || !overlayEl) {
    onComplete();
    return;
  }

  // ── 1. Sync article video to feed's current frame ─────────────────────────
  if (videoEl && overlayEl) {
    const slide0Video = overlayEl.querySelector(
      '.feed-slide:first-child .feed-video-el',
    ) as HTMLVideoElement | null;
    if (slide0Video && slide0Video.readyState >= 2) {
      try { videoEl.currentTime = slide0Video.currentTime; } catch { /* ok */ }
    }
  }

  // ── 2. Keep article video playing for smooth portal animation ─────────────
  if (videoEl) {
    videoEl.muted       = true;
    videoEl.playsInline = true;
    videoEl.play().catch(() => {});
  }

  // ── 3. Hide feed overlay — portal will cover it at z-index 9998 ───────────
  gsap.set(overlayEl, { opacity: 0 });

  const from = shellEl
    ? shellEl.getBoundingClientRect()
    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  const to = widgetEl?.getBoundingClientRect();

  // Widget off-screen fallback — just unmount without animation
  if (!to || to.bottom < 0 || to.top > window.innerHeight) {
    onComplete();
    return;
  }

  // ── 4. Create portal at fullscreen ────────────────────────────────────────
  const portal = document.createElement('div');
  Object.assign(portal.style, {
    position:      'fixed',
    top:           '0',
    left:          '0',
    overflow:      'hidden',
    zIndex:        '9998',
    pointerEvents: 'none',
    background:    '#000',
  });
  document.body.appendChild(portal);

  const safetyTimer = setTimeout(() => {
    if (portal.isConnected) {
      returnVideo();
      portal.remove();
      onComplete();
    }
  }, CLOSE_DURATION * 1000 + 500);

  const videoParent = videoEl?.parentElement ?? null;
  const nextSibling = videoEl?.nextSibling   ?? null;
  if (videoEl) portal.appendChild(videoEl);

  function returnVideo() {
    if (!videoEl || !videoParent) return;
    try {
      if (nextSibling && videoParent.contains(nextSibling as Node)) {
        videoParent.insertBefore(videoEl, nextSibling as Node);
      } else {
        videoParent.appendChild(videoEl);
      }
    } catch {
      try { videoParent.appendChild(videoEl); } catch { /* detached */ }
    } finally {
      videoEl.style.willChange = 'auto';
      void videoEl.getBoundingClientRect();
      requestAnimationFrame(() => { videoEl.style.willChange = ''; });
    }
  }

  // ── 5. Place portal at fullscreen, shrink to widget bounds ────────────────
  gsap.set(portal, {
    x:            from.left,
    y:            from.top,
    width:        from.width,
    height:       from.height,
    borderRadius: SHELL_RADIUS,
  });

  gsap.to(portal, {
    x:            to.left,
    y:            to.top,
    width:        to.width,
    height:       to.height,
    borderRadius: WIDGET_RADIUS,
    duration:     CLOSE_DURATION,
    ease:         CLOSE_EASE,
    onComplete() {
      clearTimeout(safetyTimer);
      returnVideo();
      portal.remove();
      onComplete();
    },
  });
}
