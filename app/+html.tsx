import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering (expo export --platform web).
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        {/* Google tag (gtag.js) */}
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-LJQG26T4ZP" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-LJQG26T4ZP');
            `,
          }}
        />
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace</title>
        <meta
          name="description"
          content="Leteski is a peer-to-peer skill exchange platform where people teach what they know, join live classes, and learn what they love."
        />
        <meta
          name="keywords"
          content="skill exchange, peer to peer learning, skill swap, teach skills, learn skills, live classes, online tutoring, credit economy, leteski"
        />
        <meta name="author" content="Leteski" />
        <meta name="publisher" content="Gizmoverse Private Limited" />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
        <link rel="canonical" href="https://leteski.com" />

        {/* Open Graph / Social Media */}
        <meta property="og:type" content="website" />
        <meta property="og:title" content="Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace" />
        <meta
          property="og:description"
          content="leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other, joining live group classes, and earning real money while they teach."
        />
        <meta property="og:url" content="https://leteski.com" />
        <meta property="og:site_name" content="Leteski" />
        <meta property="og:image" content="https://leteski.com/logo-web.png" />
        <meta property="og:image:width" content="512" />
        <meta property="og:image:height" content="512" />
        <meta property="og:image:alt" content="Leteski Logo" />

        {/* Twitter Cards */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace" />
        <meta
          name="twitter:description"
          content="Trade skills, join live classes, and learn what you love on Leteski."
        />
        <meta name="twitter:image" content="https://leteski.com/logo-web.png" />

        <meta name="theme-color" content="#4338CA" />

        {/* High-priority Preconnect & DNS-Prefetch to eliminate handshake latency (Boosts LCP & Speed Index) */}
        <link rel="preconnect" href="https://api.leteski.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.leteski.com" />
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link rel="preconnect" href="https://i.pravatar.cc" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://i.pravatar.cc" />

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
