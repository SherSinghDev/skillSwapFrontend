import { Redirect, useSegments, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useAuth } from '@/providers/auth';
import { useOnboarding } from '@/providers/onboarding';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import WebHomePage from '@/components/web/WebHomePage';
import { HOMEPAGE_FAQ_SCHEMA } from '@/constants/faqs';

const HOMEPAGE_ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  "@id": "https://leteski.com/#organization",
  "name": "LETESKI",
  "legalName": "Gizmoverse Private Limited",
  "url": "https://leteski.com/",
  "description": "LETESKI is a hybrid skill-exchange and learning platform where people teach what they know and learn what they don't. Members can exchange skills through peer-to-peer learning without money and access paid classes and learning opportunities. Teachers can earn through eligible paid offerings.",
  "slogan": "Learn. Teach. Exchange.",
  "foundingDate": "2026-04-06",
  "logo": {
    "@type": "ImageObject",
    "url": "https://play-lh.googleusercontent.com/35J-ORwusrzWcMKh393skhcvv_02vx6aaAN7Sx9ApGtSK0uC05J1ARQYM72i8PYrI8M__MHAxI81Xkzhq8-nzSg"
  },
  "image": "https://play-lh.googleusercontent.com/35J-ORwusrzWcMKh393skhcvv_02vx6aaAN7Sx9ApGtSK0uC05J1ARQYM72i8PYrI8M__MHAxI81Xkzhq8-nzSg",
  "email": "support@leteski.com",
  "telephone": "+91-9818598508",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "C-111, F/F KH. No. 133/1, Gali No. 12, Garhi Mandu",
    "addressLocality": "East Delhi",
    "addressRegion": "Delhi",
    "postalCode": "110053",
    "addressCountry": "IN"
  },
  "contactPoint": {
    "@type": "ContactPoint",
    "contactType": "Customer Support",
    "email": "support@leteski.com",
    "telephone": "+91-9818598508"
  },
  "areaServed": {
    "@type": "Country",
    "name": "India"
  },
  "sameAs": [
    "https://www.instagram.com/leteski/",
    "https://www.linkedin.com/company/leteski/?viewAsMember=true",
    "https://www.youtube.com/@Leteski"
  ],
  "knowsAbout": [
    "Skill Exchange",
    "Peer-to-Peer Learning",
    "Online Education",
    "Knowledge Sharing",
    "Skill Development",
    "Teaching and Learning"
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
        <link rel="canonical" href="https://leteski.com/" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOMEPAGE_ORGANIZATION_SCHEMA) }}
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
