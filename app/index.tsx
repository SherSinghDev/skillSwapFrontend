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
      "@id": "https://leteski.com/#organization",
      "name": "LETESKI",
      "legalName": "Gizmoverse Private Limited",
      "url": "https://leteski.com/",
      "logo": {
        "@type": "ImageObject",
        "@id": "https://leteski.com/#logo",
        "url": "https://leteski.com/logo-web.webp",
        "contentUrl": "https://leteski.com/logo-web.webp"
      },
      "description": "LETESKI is a hybrid skill-exchange and learning platform where people can teach what they know, learn new skills, exchange knowledge, join paid classes, and earn money by teaching.",
      "slogan": "Learn. Teach. Exchange.",
      "foundingDate": "2026-04-06",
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
      "sameAs": [
        "https://www.instagram.com/leteski/",
        "https://www.linkedin.com/company/leteski/?viewAsMember=true",
        "https://www.youtube.com/@Leteski"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://leteski.com/#website",
      "url": "https://leteski.com/",
      "name": "LETESKI",
      "alternateName": "Leteski",
      "description": "Discover, teach, learn, and exchange skills through LETESKI, a hybrid skill-exchange and learning marketplace where people can share knowledge, join paid classes, and learn through skill exchanges.",
      "publisher": {
        "@id": "https://leteski.com/#organization"
      },
      "inLanguage": "en-IN"
    },
    {
      "@type": "WebPage",
      "@id": "https://leteski.com/#webpage",
      "url": "https://leteski.com/",
      "name": "LETESKI - Learn. Teach. Exchange.",
      "description": "Discover new skills, teach what you know, exchange knowledge, join live classes, and earn money by sharing your expertise on LETESKI.",
      "isPartOf": {
        "@id": "https://leteski.com/#website"
      },
      "about": {
        "@id": "https://leteski.com/#organization"
      },
      "publisher": {
        "@id": "https://leteski.com/#organization"
      },
      "primaryImageOfPage": {
        "@id": "https://leteski.com/#logo"
      },
      "breadcrumb": {
        "@id": "https://leteski.com/#breadcrumb"
      },
      "inLanguage": "en-IN"
    },
    {
      "@type": "BreadcrumbList",
      "@id": "https://leteski.com/#breadcrumb",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://leteski.com/"
        }
      ]
    },
    {
      "@type": "FAQPage",
      "@id": "https://leteski.com/#faq",
      "url": "https://leteski.com/",
      "name": "Frequently Asked Questions About LETESKI",
      "isPartOf": {
        "@id": "https://leteski.com/#webpage"
      },
      "mainEntity": [
        {
          "@type": "Question",
          "name": "What is skill exchange and how does it work?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Skill exchange on LETESKI lets you learn a new skill in exchange for sharing a skill you already know, without spending money. For example, if you are good at music and want to learn running, you can connect with someone who is good at running and wants to learn music. Both people exchange their knowledge and skills without paying money."
          }
        },
        {
          "@type": "Question",
          "name": "Can I trade services without spending money?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. On LETESKI, you can learn something new without paying money by exchanging your existing skills with another person. You can teach someone what you know in return for learning from them. Alternatively, if you do not want to exchange skills, you can pay the teacher. LETESKI offers both paid learning and skill exchange options."
          }
        },
        {
          "@type": "Question",
          "name": "How do I find freelance work in India without experience?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "You do not necessarily need years of experience to start earning. If you have knowledge or a skill that you can teach others, you can share it through LETESKI and potentially earn money from home. LETESKI connects people who have knowledge with people who want to learn."
          }
        },
        {
          "@type": "Question",
          "name": "What payment methods does LETESKI support?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "LETESKI supports payment methods such as UPI, credit cards, debit cards, and net banking. Users can also contact the LETESKI team directly for payment assistance. If team members are unavailable, users may need to wait for a callback."
          }
        },
        {
          "@type": "Question",
          "name": "How do I get paid on LETESKI?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "You can receive payments through your preferred available payment method, such as UPI or bank transfer. The payment method depends on the arrangement and available payment options."
          }
        },
        {
          "@type": "Question",
          "name": "What skills can I exchange on LETESKI?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "You can exchange a wide range of skills on LETESKI, provided you genuinely have the knowledge or ability to teach them. LETESKI reviews user profiles and verifies submitted qualifications or supporting documents to help ensure that skill and educational claims are genuine."
          }
        },
        {
          "@type": "Question",
          "name": "Is LETESKI safe and secure?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "LETESKI uses an SSL certificate to encrypt information transferred between your browser and the website. Users should also follow standard online safety practices and avoid sharing sensitive information unnecessarily."
          }
        },
        {
          "@type": "Question",
          "name": "Is LETESKI free to use?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes, browsing and exploring LETESKI is free. Users can discover different skills, explore learning opportunities, and connect with the platform. However, some learning arrangements may involve paid services, while others allow users to exchange skills without spending money."
          }
        },
        {
          "@type": "Question",
          "name": "Why should someone use LETESKI?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "LETESKI is a learning and teaching platform where people can share their knowledge, learn new skills, exchange services, and earn money. It offers flexible opportunities to learn through paid lessons or skill exchanges."
          }
        },
        {
          "@type": "Question",
          "name": "How can users teach and learn without relying exclusively on traditional paid courses?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "The main goal of LETESKI is to make learning more accessible. Many people around India and worldwide cannot afford expensive education or traditional courses. LETESKI helps people connect with others, exchange knowledge, teach their existing skills, and learn new ones without necessarily spending money."
          }
        },
        {
          "@type": "Question",
          "name": "What is LETESKI?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "LETESKI is a platform where people can teach, learn, and earn. For example, someone who knows graphic designing can connect with someone who knows YouTube SEO. They can exchange skills and learn from each other without paying money, or choose to pay for lessons if they prefer."
          }
        }
      ]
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
