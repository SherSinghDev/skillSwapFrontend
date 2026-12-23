import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering (expo export --platform web).
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        {/* Google tag (gtag.js) - deferred until first user interaction or 4.5s post-load */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              (function(){
                var loaded = false;
                function loadGtag() {
                  if (loaded) return;
                  loaded = true;
                  window.removeEventListener('pointerdown', loadGtag);
                  window.removeEventListener('touchstart', loadGtag);
                  window.removeEventListener('keydown', loadGtag);
                  window.removeEventListener('scroll', loadGtag);
                  var s = document.createElement('script');
                  s.async = true;
                  s.src = 'https://www.googletagmanager.com/gtag/js?id=G-LJQG26T4ZP';
                  document.head.appendChild(s);
                  gtag('js', new Date());
                  gtag('config', 'G-LJQG26T4ZP');
                }
                window.addEventListener('pointerdown', loadGtag, { passive: true, once: true });
                window.addEventListener('touchstart', loadGtag, { passive: true, once: true });
                window.addEventListener('keydown', loadGtag, { passive: true, once: true });
                window.addEventListener('scroll', loadGtag, { passive: true, once: true });
                window.addEventListener('load', function() {
                  setTimeout(loadGtag, 10000);
                });
              })();
            `,
          }}
        />
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <meta
          name="keywords"
          content="skill exchange, peer to peer learning, skill swap, teach skills, learn skills, live classes, online tutoring, credit economy, Leteski"
        />
        <meta name="author" content="Leteski" />
        <meta name="publisher" content="Gizmoverse Private Limited" />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />

        {/* Open Graph / Social Media */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Leteski" />
        <meta property="og:image" content="https://leteski.com/logo-web.png" />
        <meta property="og:image:width" content="512" />
        <meta property="og:image:height" content="512" />
        <meta property="og:image:alt" content="Leteski Logo" />

        {/* Twitter Cards */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content="https://leteski.com/logo-web.png" />

        <meta name="theme-color" content="#4338CA" />

        {/* High-priority Preconnect & DNS-Prefetch to eliminate handshake latency (Boosts LCP & Speed Index) */}
        <link rel="preconnect" href="https://api.leteski.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.leteski.com" />
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />

        {/* Instant Logo Preload for zero render delay on homepage and login */}
        <link rel="preload" as="image" href="/logo-web.webp" type="image/webp" fetchPriority="high" />

        {/* Agentic Resource Discovery & LLM Discoverability */}
        <link rel="ard" href="/.well-known/ard.json" />
        <link rel="alternate" type="text/markdown" href="/llms.txt" />

        <ScrollViewStyleReset />

        <style
          dangerouslySetInnerHTML={{
            __html: `
              @supports (font-display: swap) {
                * {
                  font-display: swap;
                }
              }
              html, body {
                margin: 0;
                padding: 0;
                height: 100%;
                background-color: #F8FAFC;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                text-rendering: optimizeLegibility;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
              }
              #root {
                display: flex;
                height: 100%;
                flex: 1;
              }
              @media (max-width: 768px) {
                .logo-tagline {
                  display: none !important;
                }
              }
              /* Content-visibility optimization for Speed Index and TBT */
              .cv-auto {
                content-visibility: auto;
                contain-intrinsic-size: 1px 700px;
              }
              img {
                image-rendering: -webkit-optimize-contrast;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
