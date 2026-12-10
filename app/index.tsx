import { Redirect, useSegments, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useAuth } from '@/providers/auth';
import { useOnboarding } from '@/providers/onboarding';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import WebHomePage from '@/components/web/WebHomePage';
import { HOMEPAGE_FAQ_SCHEMA } from '@/constants/faqs';

const HOMEPAGE_GRAPH_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://leteski.com/#website",
      "url": "https://leteski.com/",
      "name": "Leteski",
      "alternateName": "LETESKI",
      "description": "Leteski is an online platform where people can teach, learn, and exchange skills.",
      "publisher": {
        "@id": "https://leteski.com/#organization"
      },
      "inLanguage": "en"
    },
    {
      "@type": "Organization",
      "@id": "https://leteski.com/#organization",
      "name": "Leteski",
      "url": "https://leteski.com/",
      "description": "Leteski is a platform for learning, teaching, and exchanging skills. Users can connect with teachers and learners, join classes, and exchange skills through a skill-barter system."
    }
  ]
};

const HOMEPAGE_WEBPAGE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": [
    "WebPage",
    "ProfilePage"
  ],
  "@id": "https://leteski.com/#webpage",
  "url": "https://leteski.com/",
  "name": "LETESKI - Learn. Teach. Exchange.",
  "description": "LETESKI is a hybrid skill-exchange and learning platform where people can teach, learn, exchange skills, join paid classes and grow together.",
  "inLanguage": "en-IN",
  "isPartOf": {
    "@type": "WebSite",
    "@id": "https://leteski.com/#website",
    "url": "https://leteski.com/",
    "name": "LETESKI"
  },
  "about": {
    "@id": "https://leteski.com/#organization"
  },
  "mainEntity": {
    "@id": "https://leteski.com/#organization"
  },
  "publisher": {
    "@id": "https://leteski.com/#organization"
  },
  "primaryImageOfPage": {
    "@type": "ImageObject",
    "url": "https://play-lh.googleusercontent.com/35J-ORwusrzWcMKh393skhcvv_02vx6aaAN7Sx9ApGtSK0uC05J1ARQYM72i8PYrI8M__MHAxI81Xkzhq8-nzSg"
  }
};

export default function Index() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { hasCompletedOnboarding, isChecking } = useOnboarding();
  const pathname = usePathname();

  const isLoading = authLoading || isChecking;

  // -------------------------------------------------------------
  // MOBILE APP BEHAVIOR (Android & iOS)
  // This page is strictly NOT shown on the mobile app. The app flow remains identical.
  // -------------------------------------------------------------
  if (Platform.OS !== 'web') {
    if (isLoading) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      );
    }

    if (!isAuthenticated) {
      return <Redirect href="/login" />;
    }

    if (!hasCompletedOnboarding) {
      return <Redirect href="/onboarding" />;
    }

    return <Redirect href="/(tabs)/home" />;
  }

  // -------------------------------------------------------------
  // WEBSITE BEHAVIOR (leteski.com / root '/' on web)
  // Renders the dedicated homepage for web visitors (unmounts when navigated away so Home headings don't leak into other routes)
  // -------------------------------------------------------------
  if (pathname && pathname !== '/' && pathname !== '/index') {
    return null;
  }

  return (
    <>
      <Head>
        <title>Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace</title>
        <meta
          name="description"
          content="Leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other, joining live group classes, and earning real money while they teach."
        />
        <link rel="canonical" href="https://leteski.com/" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOMEPAGE_GRAPH_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOMEPAGE_WEBPAGE_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOMEPAGE_FAQ_SCHEMA) }}
        />
      </Head>
      <WebHomePage />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
