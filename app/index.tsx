import { Redirect, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useAuth } from '@/providers/auth';
import { useOnboarding } from '@/providers/onboarding';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import WebHomePage from '@/components/web/WebHomePage';

const WEBPAGE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": "https://leteski.com/#webpage",
  "url": "https://leteski.com/",
  "name": "Leteski — Peer-to-Peer Skill Exchange & Learning Marketplace",
  "description": "Leteski is a peer-to-peer skill exchange platform where people teach what they know, join live classes, and learn what they love.",
  "isPartOf": {
    "@id": "https://leteski.com/#website"
  },
  "about": {
    "@id": "https://leteski.com/#organization"
  },
  "publisher": {
    "@id": "https://leteski.com/#organization"
  },
  "inLanguage": "en"
};

const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://leteski.com/#website",
  "url": "https://leteski.com/",
  "name": "Leteski",
  "description": "Leteski is a peer-to-peer skill exchange platform where people teach what they know, join live classes, and learn what they love.",
  "publisher": {
    "@id": "https://leteski.com/#organization"
  },
  "inLanguage": "en"
};

const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://leteski.com/#organization",
  "name": "Leteski",
  "legalName": "Leteski",
  "url": "https://leteski.com/",
  "logo": {
    "@type": "ImageObject",
    "@id": "https://leteski.com/#logo",
    "url": "https://leteski.com/logo-web.webp",
    "contentUrl": "https://leteski.com/logo-web.webp"
  },
  "description": "Leteski is a peer-to-peer skill exchange platform where people teach what they know, join live classes, and learn what they love.",
  "email": "support@leteski.com",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Third Floor, 2748, Gali Number 23, Beadonpura, Karol Bagh",
    "addressLocality": "New Delhi",
    "addressRegion": "Delhi",
    "postalCode": "110005",
    "addressCountry": "IN"
  },
  "sameAs": [
    "https://www.facebook.com/profile.php?id=61596870262574",
    "https://www.instagram.com/leteski_/",
    "https://www.linkedin.com/company/144158051/",
    "https://www.youtube.com/@Leteski"
  ]
};


const HOMEPAGE_FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How do I withdraw earnings on Leteski?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "You can withdraw your available earnings through Leteski's withdrawal option. Simply add your bank details, enter the withdrawal amount, and submit your request, subject to applicable withdrawal terms."
      }
    },
    {
      "@type": "Question",
      "name": "How many credits do you earn per swap or class?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Credits earned on Leteski depend on the class or skill-swap arrangement. You can use your credits to learn new skills or withdraw eligible earnings as money."
      }
    },
    {
      "@type": "Question",
      "name": "Does Leteski charge a platform commission or fee on payouts?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. Leteski charges teachers a 20% commission on their earnings, which includes the platform fee. The remaining 80% goes to the teacher."
      }
    },
    {
      "@type": "Question",
      "name": "What is the minimum withdrawal amount, and which Indian payment methods (UPI, bank transfer) are supported?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Currently, Leteski does not have a minimum withdrawal limit. Teachers can withdraw their available earnings without meeting a minimum balance requirement. Multiple payment methods are available, including UPI and bank transfers."
      }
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBPAGE_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_SCHEMA) }}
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
