import { Redirect, useSegments, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useAuth } from '@/providers/auth';
import { useOnboarding } from '@/providers/onboarding';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import WebHomePage from '@/components/web/WebHomePage';

const HOMEPAGE_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://leteski.com",
      "name": "Leteski",
      "legalName": "Gizmoverse Private Limited",
      "url": "https://leteski.com",
      "foundingDate": "2023",
      "description": "Leteski is a peer-to-peer learning and skill exchange marketplace by Gizmoverse Private Limited where users teach what they know, learn what they love, join live classes, and earn credits.",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "Karol Bagh",
        "addressLocality": "Delhi",
        "addressRegion": "Delhi",
        "postalCode": "110053",
        "addressCountry": "IN"
      },
      "sameAs": [
        "https://www.linkedin.com/company/leteski/",
        "https://www.youtube.com/channel/UC9VCiTZL7WChq4GmBDmBOcw",
        "https://www.instagram.com/leteski_",
        "https://www.facebook.com/people/Leteski/61596870262574/"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://leteski.com#website",
      "url": "https://leteski.com",
      "name": "Leteski",
      "description": "Peer-to-peer skill exchange platform and learning marketplace.",
      "publisher": {
        "@id": "https://leteski.com"
      },
      "inLanguage": "en-IN"
    },
    {
      "@type": "WebPage",
      "@id": "https://leteski.com#webpage",
      "url": "https://leteski.com",
      "name": "Leteski — Peer-to-Peer Skill Exchange & Learning Marketplace",
      "description": "Trade skills, join live 1-on-1 swaps or group classes, and earn money teaching on Leteski.",
      "isPartOf": {
        "@id": "https://leteski.com#website"
      },
      "about": {
        "@id": "https://leteski.com"
      },
      "inLanguage": "en-IN"
    }
  ]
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
  // Renders the dedicated homepage for web visitors
  // -------------------------------------------------------------
  return (
    <>
      <Head>
        <title>Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace</title>
        <meta
          name="description"
          content="leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other, joining live group classes, and earning real money while they teach."
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOMEPAGE_SCHEMA) }}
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
