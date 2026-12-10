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
      "@id": "https://www.leteski.com/#organization",
      "name": "Leteski",
      "url": "https://www.leteski.com/",
      "logo": {
        "@type": "ImageObject",
        "@id": "https://www.leteski.com/#logo",
        "url": "https://leteski.com/logo-web.webp",
        "contentUrl": "https://leteski.com/logo-web.webp",
        "caption": "Leteski Logo"
      },
      "description": "Leteski is a learning and teaching platform where people can teach, learn, earn money and exchange skills with others."
    },
    {
      "@type": "WebSite",
      "@id": "https://www.leteski.com/#website",
      "url": "https://www.leteski.com/",
      "name": "Leteski",
      "alternateName": "Leteski - Learn Teach Exchange",
      "description": "Discover opportunities to learn new skills, teach others, earn money and exchange skills through Leteski.",
      "publisher": {
        "@id": "https://www.leteski.com/#organization"
      },
      "inLanguage": "en-IN"
    },
    {
      "@type": "WebPage",
      "@id": "https://www.leteski.com/#webpage",
      "url": "https://www.leteski.com/",
      "name": "Leteski: Learn Teach Exchange",
      "description": "Teach what you know and learn what you love with Leteski. Discover teachers, learners and opportunities to exchange skills or learn by paying.",
      "isPartOf": {
        "@id": "https://www.leteski.com/#website"
      },
      "about": {
        "@id": "https://www.leteski.com/#organization"
      },
      "publisher": {
        "@id": "https://www.leteski.com/#organization"
      },
      "inLanguage": "en-IN"
    },
    {
      "@type": "FAQPage",
      "@id": "https://www.leteski.com/#faq",
      "url": "https://www.leteski.com/",
      "isPartOf": {
        "@id": "https://www.leteski.com/#webpage"
      },
      "mainEntity": [
        {
          "@type": "Question",
          "name": "What is skill exchange and how does it work?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Skill exchange on Leteski lets you learn a new skill in exchange for sharing a skill you already know, all without spending any money. Let's take an example: I am really good at music, and I want to learn running. On the other hand, there's another person who wants to learn music and is really good at running�in fact, they're almost a champion at it. So, both of us can exchange our skills through Skill Exchange, where we teach what we know and learn something new in return, without spending any money."
          }
        },
        {
          "@type": "Question",
          "name": "Can I trade services without spending money?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "The concept is simple: On Leteski, you don't have to pay money to learn something new. You can also exchange your skills for knowledge! Want to learn from a teacher without spending money? No problem! Teach them something you know in return, and both of you benefit. But if you don't want to teach in exchange, you can simply pay the teacher and learn. Leteski gives you both options: Learn by paying money or learn by exchanging skills. Because sometimes, your skills are worth just as much as money!"
          }
        },
        {
          "@type": "Question",
          "name": "How do I find freelance work in India without experience?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "You don't need years of experience to start earning. All you need is knowledge of something you can teach! Yes, you can earn money from the comfort of your home by sharing what you know with others. And since you've made it this far, why not visit Leteski.com and explore it yourself? You might find the answer you've been looking for right there! You have knowledge. Someone wants to learn. Leteski brings you together!"
          }
        },
        {
          "@type": "Question",
          "name": "What payment methods does Leteski support?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "By UPI, Credit Card, Debit Card, Net Banking, almost every other payment methods. In simple words, you can directly call and pay the amount, but at time our team members should be free another wise, you have to wait. Whenever they free, they call you back."
          }
        },
        {
          "@type": "Question",
          "name": "How do I get paid on Leteski?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "By UPI, Credit Card, Debit Card, Net Banking, almost every other payment methods. It up to you, how you want. Like by UPI, transfer to account, or any other."
          }
        },
        {
          "@type": "Question",
          "name": "What skills can I exchange on Leteski?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Every skill that you have but first, it will be verified that in actual you have skills or you are pretending to have. Because some people do over smartness they upload fake documents but we want to tell you that we go through every profile and check by our own side that person is having original degree or not."
          }
        },
        {
          "@type": "Question",
          "name": "Is Leteski safe and secure?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "If we talk technically our website have SSL certificate. In simple words, you are totally secure from every side."
          }
        },
        {
          "@type": "Question",
          "name": "Is Leteski free to use?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes, absolutely free. Just visit as a social media platforms. Additionally, you will see what you like, and they no one will stop or gonna stop you from learning that specific skill."
          }
        },
        {
          "@type": "Question",
          "name": "Why should someone use Leteski?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Leteski is a brilliant learning & teaching platform, that's why. Further, you can earn real money through the platform."
          }
        },
        {
          "@type": "Question",
          "name": "How can users teach and learn without relying exclusively on traditional paid courses?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "The main motive behind the Leteski platform is this only. There are so many people all across the India or you can say worldwide, they not have that much money to invest in Education."
          }
        },
        {
          "@type": "Question",
          "name": "What is Leteski?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Leteski is platform where you can teach, learn, and earn. For example: You know graphic designing and someone out there know YouTube SEO. You can learn the specific skills you want by paying fees or you can teach that person, the skill he wants to learn. Then no money is required to learn."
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
