import type { RefObject } from 'react';
import '../article.css';
import { ArticleVideoEntry } from './ArticleVideoEntry';
import type { ArticleVideoEntryHandle } from './ArticleVideoEntry';

const VIDEO_SRC        = '/videos/v1.mp4';
const VIDEO_TITLE      = 'From Russia To China, Which Countries Have Nuclear Weapons?';
const VIDEO_FULL_TITLE =
  'From Russia To China, Which Countries Have Nuclear Weapons? ' +
  'Experts weigh in on the global nuclear landscape and what it means ' +
  'for international security in 2026.';

const NAV_LINKS = ['Articles', 'World', 'Nation', 'Tech', 'Opinion', 'Sports', 'Life'];

const TRENDING = [
  'Latvia joins multinational force in response to escalating tensions',
  'Tech officials warn of AI-driven misinformation ahead of state elections',
  'Wildfire warnings issued across three western states as drought worsens',
  "Children's game \"You Never Know\" takes over social media in 2026",
  "Championships: What does our team's victory mean for the city?",
];

export function ArticlePage({
  onOpenFeed,
  scrollLocked = false,
  videoWidgetRef,
}: {
  onOpenFeed: () => void;
  scrollLocked?: boolean;
  videoWidgetRef?: RefObject<ArticleVideoEntryHandle | null>;
}) {
  return (
    <div className="article-page">

      {/* ── Desktop navigation bar (hidden on mobile via CSS) ── */}
      <nav className="article-nav" aria-label="Site navigation">
        <div className="article-nav-inner">
          <div className="article-nav-logo">THE DAILY NEWS</div>
          <ul className="article-nav-links" role="list">
            {NAV_LINKS.map(label => (
              <li key={label}><a href="#" className="article-nav-link">{label}</a></li>
            ))}
          </ul>
          <div className="article-nav-actions">
            <button type="button" className="article-nav-icon-btn" aria-label="Search">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </button>
            <button type="button" className="article-nav-subscribe-btn">Subscribe</button>
          </div>
        </div>
      </nav>

      {/* ── Desktop masthead strip (hidden on mobile via CSS) ── */}
      <div className="article-pub-strip">
        <div className="article-pub-strip-inner">
          <div className="article-pub-strip-line" aria-hidden="true" />
          <span className="article-pub-strip-name">THE DAILY NEWS</span>
          <div className="article-pub-strip-line" aria-hidden="true" />
        </div>
      </div>

      {/* ── Mobile header (hidden on desktop via CSS) ── */}
      <header className="article-header">
        <div className="article-logo">Publisher</div>
        <p className="article-byline">News &amp; Stories</p>
      </header>

      {/* ── Page body ── */}
      <main className={`article-main${scrollLocked ? ' article-main--locked' : ''}`}>
        <div className="article-body-wrap">

          {/* ────────────────────── Main article column ────────────────────── */}
          <article className="article-main-column">

            {/* Breadcrumb (desktop only) */}
            <nav className="article-category" aria-label="Breadcrumb">
              <span>NEWS</span>
              <span className="article-category-sep">›</span>
              <span>POLITICS</span>
              <span className="article-category-badge">LIVE</span>
            </nav>

            {/* Headline — shared across mobile and desktop */}
            <h1 className="article-headline">
              Thousands Gather for Historic Protest in City Center: Live Updates
            </h1>

            {/* Subheadline (desktop only) */}
            <p className="article-subheadline">
              Demonstrators are calling for immediate policy changes as city officials
              prepare to address the growing crowds.
            </p>

            {/* Byline row (desktop only) */}
            <div className="article-meta">
              <div className="article-meta-left">
                <span className="article-meta-author">By Sarah Jenkins and Martha Haines</span>
                <span className="article-meta-sep" aria-hidden="true">•</span>
                <time className="article-meta-date" dateTime="2026-03-08T09:30">
                  March 8, 2026, 9:30 AM
                </time>
                <span className="article-meta-updated">Updated 10:15 AM</span>
              </div>
              <div className="article-meta-share" aria-label="Share article">
                <button type="button" className="article-meta-share-btn" aria-label="Share on X">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                </button>
                <button type="button" className="article-meta-share-btn" aria-label="Share on Facebook">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                </button>
                <button type="button" className="article-meta-share-btn" aria-label="Share via email">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7 10-7"/></svg>
                </button>
              </div>
            </div>

            {/* Hero image (desktop only) */}
            <figure className="article-hero" aria-label="Hero image">
              <div className="article-hero-img" role="img" aria-label="Protest crowd gathered in the city plaza" />
              <figcaption className="article-hero-caption">
                Protesters fill the city plaza demanding policy reform. (Photo: The Daily News / M. Chen)
              </figcaption>
            </figure>

            {/* Lede — opening paragraph, slightly emphasised */}
            <p className="article-body article-body--lede">
              By midday Sunday, an estimated crowd of tens of thousands had filled Civic Plaza
              and spilled into surrounding blocks, many carrying hand-painted signs and chanting
              in languages spanning a dozen countries. It was, organizers said, the largest
              single gathering the city has seen in more than a decade.
            </p>

            <p className="article-body">
              The demonstration, which began peacefully in the early morning hours, reflected
              months of mounting frustration over proposed budget cuts to public housing and
              transit services. Community groups from a dozen districts coordinated the march,
              distributing water and first-aid supplies as crowds swelled through the afternoon.
            </p>

            {/* ── Embedded video widget — inline content module ── */}
            <ArticleVideoEntry
              ref={videoWidgetRef}
              src={VIDEO_SRC}
              title={VIDEO_TITLE}
              fullTitle={VIDEO_FULL_TITLE}
              onOpenFeed={onOpenFeed}
            />

            <h2 className="article-section-head">Mayor Addresses Growing Pressure</h2>

            <p className="article-body">
              Speaking briefly to reporters outside City Hall, Mayor Elena Voss said she had
              heard the message and would convene an emergency session with department heads
              Monday morning. "No one who walked past my window today could mistake what the
              city is asking for," she said. "We will listen."
            </p>

            <blockquote className="article-quote">
              "This is not just about one policy — it is about the future of our community."
            </blockquote>

            <p className="article-body">
              City officials acknowledged that the scale of Sunday's turnout had exceeded their
              projections. A spokesperson for the mayor's office said the administration remained
              "open to dialogue" but stopped short of committing to specific policy revisions
              before the week's end.
            </p>

            <h2 className="article-section-head">Demonstrators Vow to Continue</h2>

            <p className="article-body">
              Organizers from the Coalition for Housing Justice said they would remain at the
              plaza through the evening and return daily until the administration commits to a
              timeline. "We have been to meetings. We have sent letters. Today we showed up in
              person, and we will keep showing up," said lead organizer Marcus Webb.
            </p>

            <p className="article-body">
              By late afternoon, mutual aid stations had appeared at three intersections near
              the plaza, staffed by volunteers distributing food, water, and medical supplies.
              Legal observers from the city's civil liberties union were also on the ground,
              monitoring police conduct and documenting crowd conditions.
            </p>

            {/* Analysis callout (desktop only) */}
            <div className="article-analysis">
              <strong className="article-analysis-label">Analysis:</strong>
              {' '}How this protest compares to the 2020 movement.{' '}
              <a href="#" className="article-link">Read more</a>
            </div>

            <h2 className="article-section-head">What Happens Next</h2>

            <p className="article-body">
              City officials said a formal response to demonstrators' demands was expected by
              Tuesday. Representatives from three neighboring districts indicated they would
              attend a planned community press conference scheduled for 6 p.m. Monday.
            </p>

            <p className="article-body">
              The demonstration drew notable participation from both organized labor groups and
              unaffiliated residents, suggesting the coalition of voices pressing for change
              extends well beyond traditional activist networks. Whether it translates into
              policy movement will become clear in the days ahead.
            </p>

          </article>

          {/* ────────────────────── Right sidebar ────────────────────── */}
          <aside className="article-sidebar" aria-label="Sidebar">

            {/* Newsletter signup */}
            <div className="sidebar-module sidebar-newsletter">
              <h2 className="sidebar-module-title">Sign up for our newsletter</h2>
              <p className="sidebar-newsletter-desc">
                Get the stories you want straight to your inbox every morning.
              </p>
              <div className="sidebar-newsletter-form">
                <input
                  type="email"
                  className="sidebar-newsletter-input"
                  placeholder="Your email address"
                  aria-label="Email address"
                />
                <button type="button" className="sidebar-newsletter-btn">Subscribe</button>
              </div>
            </div>

            {/* Trending Now */}
            <div className="sidebar-module sidebar-trending">
              <h2 className="sidebar-module-title">
                <span className="sidebar-trending-arrow">▸</span> Trending Now
              </h2>
              <ol className="sidebar-trending-list">
                {TRENDING.map((item, i) => (
                  <li key={i} className="sidebar-trending-item">
                    <span className="sidebar-trending-num">{i + 1}</span>
                    <a href="#" className="sidebar-trending-link">{item}</a>
                  </li>
                ))}
              </ol>
            </div>

            {/* Advertisement placeholder */}
            <div className="sidebar-module sidebar-ad">
              <span className="sidebar-ad-label">Advertisement</span>
            </div>

          </aside>

        </div>{/* end article-body-wrap */}
      </main>

      {/* ── Desktop footer (hidden on mobile via CSS) ── */}
      <footer className="article-footer">
        <div className="article-footer-inner">
          <span className="article-footer-logo">THE DAILY NEWS</span>
          <div className="article-footer-links">
            <a href="#" className="article-footer-link">Politics</a>
            <a href="#" className="article-footer-link">World</a>
            <a href="#" className="article-footer-link">Tech</a>
            <a href="#" className="article-footer-link">Sports</a>
          </div>
          <div className="article-footer-meta">
            <div className="article-footer-sections">
              <span>About Us</span>
              <a href="#">Contact</a>
              <a href="#">Careers</a>
              <a href="#">Cookie Policy</a>
              <a href="#">Contact Daily</a>
              <a href="#">Advertising</a>
            </div>
            <div className="article-footer-legal">
              <span>Legal</span>
              <a href="#">Privacy Policy</a>
              <a href="#">Terms of Use</a>
              <a href="#">Cookie Policy</a>
              <a href="#">Contact Daily</a>
              <a href="#">Advertising</a>
            </div>
          </div>
          <p className="article-footer-copy">© 2026 The Daily News. All rights reserved.</p>
        </div>
      </footer>

    </div>
  );
}
