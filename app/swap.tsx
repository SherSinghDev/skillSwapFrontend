import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import {
  Zap,
  Repeat,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Menu,
  X,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  Video,
  Clock,
  HeartHandshake,
  Award,
  Users,
} from 'lucide-react-native';
import { useAuth } from '@/providers/auth';

const APP_LOGO = 'https://play-lh.googleusercontent.com/35J-ORwusrzWcMKh393skhcvv_02vx6aaAN7Sx9ApGtSK0uC05J1ARQYM72i8PYrI8M__MHAxI81Xkzhq8-nzSg';

// Semantic HTML Heading helpers for SEO (uses React Native Text with heading ARIA roles)
const WebH1 = ({ style, children, ...props }: any) => (
  <Text
    style={style}
    accessibilityRole="heading"
    {...(Platform.OS === 'web' ? { role: 'heading', 'aria-level': 1 } : {})}
    {...props}
  >
    {children}
  </Text>
);

const WebH2 = ({ style, children, ...props }: any) => (
  <Text
    style={style}
    accessibilityRole="heading"
    {...(Platform.OS === 'web' ? { role: 'heading', 'aria-level': 2 } : {})}
    {...props}
  >
    {children}
  </Text>
);

const WebH3 = ({ style, children, ...props }: any) => (
  <Text
    style={style}
    accessibilityRole="heading"
    {...(Platform.OS === 'web' ? { role: 'heading', 'aria-level': 3 } : {})}
    {...props}
  >
    {children}
  </Text>
);

const SWAP_FAQS = [
  {
    q: 'How does a skill swap work on Leteski?',
    a: 'You list what you can teach and what you want to learn. Our matching algorithm connects you with compatible partners. Once both agree to a swap proposal, you schedule sessions and teach each other via built-in video calls — no money changes hands.',
  },
  {
    q: 'Do I need money to exchange skills on Leteski?',
    a: 'No! Skill swaps are 100% cashless. Both participants trade their knowledge and time equally. You can also earn Leteski Credits by completing successful swaps and reviews.',
  },
  {
    q: 'What happens if my swap partner does not attend the session?',
    a: 'Leteski tracks attendance and session completions. If a partner no-shows without prior notice, their Trust Score is penalized, and you are credited back your exchange time so you can connect with another partner.',
  },
  {
    q: 'What is the Trust Score and why is it important?',
    a: 'Your Trust Score reflects your verified identity, on-time session attendance, peer ratings, and exchange completion rate. A higher score boosts your profile visibility and helps you match with top-rated partners.',
  },
  {
    q: 'What kind of skills can I exchange on Leteski?',
    a: 'You can exchange virtually any skill! Popular swaps include programming for conversational languages, UI design for marketing strategy, yoga for music lessons, and cooking for photography.',
  },
];

const SWAP_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://leteski.com/swap#webpage',
  url: 'https://leteski.com/swap',
  name: 'Skill Barter & Peer-to-Peer Knowledge Exchange – Trade Skills on Leteski',
  description:
    'Trade skills without money on Leteski. Connect with peer learners, barter your expertise, and learn new skills through live 1-on-1 exchanges.',
  publisher: {
    '@type': 'EducationalOrganization',
    name: 'LETESKI',
    url: 'https://leteski.com/',
  },
  mainEntity: {
    '@type': 'FAQPage',
    mainEntity: SWAP_FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  },
};

export default function SwapScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { width: windowWidth } = useWindowDimensions();
  const isMobile = windowWidth < 800;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const handleStartSwap = () => {
    if (isAuthenticated) {
      router.push('/(tabs)/swaps' as any);
    } else {
      router.push('/login');
    }
  };

  return (
    <View style={styles.pageContainer}>
      <Head>
        <title>Skill Swap &amp; Barter – Exchange Skills &amp; Learn Free on Leteski</title>
        <meta
          name="description"
          content="Trade skills without money on Leteski. Connect with peer learners, barter your expertise, and learn new skills through 1-on-1 live exchanges."
        />
        <meta
          name="keywords"
          content="skill swap, skill barter, peer to peer learning, trade skills, free learning, cashless exchange, language exchange, coding barter, leteski"
        />
        <link rel="canonical" href="https://leteski.com/swap" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SWAP_SCHEMA) }}
        />
      </Head>

      <Stack.Screen options={{ headerShown: false }} />

      {/* TOP HEADER */}
      <header style={headerHtmlStyle}>
        <View style={styles.headerInner}>
          <TouchableOpacity
            style={styles.logoContainer}
            onPress={() => router.push('/')}
            activeOpacity={0.8}
          >
            <Image
              source={{ uri: APP_LOGO }}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <View style={styles.logoTextGroup}>
              <Text style={styles.logoTitle}>
                Leteski<Text style={styles.logoHighlight}>.com</Text>
              </Text>
              <Text style={styles.logoTagline}>SKILL BARTER</Text>
            </View>
          </TouchableOpacity>

          {/* Desktop Nav */}
          {!isMobile && (
            <View style={styles.navLinks}>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/teach' as any)}
              >
                <Text style={styles.navLinkText}>Teach</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/learn' as any)}
              >
                <Text style={styles.navLinkText}>Learn</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.navLinkItem, styles.navLinkActive]}
                onPress={() => router.push('/swap' as any)}
              >
                <Text style={[styles.navLinkText, styles.navLinkTextActive]}>Swap</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/about')}
              >
                <Text style={styles.navLinkText}>About Us</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/privacy')}
              >
                <Text style={styles.navLinkText}>Privacy Policy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/contact')}
              >
                <Text style={styles.navLinkText}>Contact Us</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Header Action */}
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.ctaHeaderBtn}
              onPress={handleStartSwap}
              activeOpacity={0.85}
            >
              <Zap size={16} color="#FFFFFF" />
              <Text style={styles.ctaHeaderBtnText}>Start a Swap</Text>
            </TouchableOpacity>

            {isMobile && (
              <TouchableOpacity
                style={styles.mobileMenuBtn}
                onPress={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X size={24} color="#0F172A" /> : <Menu size={24} color="#0F172A" />}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Mobile Dropdown Menu */}
        {isMobile && mobileMenuOpen && (
          <View style={styles.mobileNavDropdown}>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/teach' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Teach</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/learn' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Learn</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.mobileNavItem, styles.mobileNavActive]}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/swap' as any);
              }}
            >
              <Text style={[styles.mobileNavText, styles.mobileNavTextActive]}>Swap (Current)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/about');
              }}
            >
              <Text style={styles.mobileNavText}>About Us</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/privacy');
              }}
            >
              <Text style={styles.mobileNavText}>Privacy Policy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/contact');
              }}
            >
              <Text style={styles.mobileNavText}>Contact Us</Text>
            </TouchableOpacity>
          </View>
        )}
      </header>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO SECTION */}
        <View style={styles.heroSection}>
          <View style={styles.heroContent}>
            <View style={styles.heroBadge}>
              <Sparkles size={14} color="#6366F1" />
              <Text style={styles.heroBadgeText}>100% CASHLESS • KNOWLEDGE BARTER</Text>
            </View>

            {/* H1 Tag */}
            <WebH1 style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>
              Skill Barter &amp; Peer-to-Peer Knowledge Exchange – Trade Skills Without Money
            </WebH1>

            <Text style={styles.heroSubtitle}>
              Trade what you know for what you want to learn. Exchange coding for French, guitar for graphic design,
              or fitness for digital marketing — no money required, just knowledge and shared growth.
            </Text>

            <View style={styles.heroBtnRow}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={handleStartSwap}
                activeOpacity={0.85}
              >
                <Text style={styles.heroPrimaryBtnText}>Find a Swap Partner</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                onPress={() => router.push('/(tabs)/explore')}
                activeOpacity={0.85}
              >
                <Text style={styles.heroSecondaryBtnText}>Explore Available Skills</Text>
              </TouchableOpacity>
            </View>

            {/* Feature Highlights */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>Zero ₹</Text>
                <Text style={styles.statLabel}>100% Cashless</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>Built-In</Text>
                <Text style={styles.statLabel}>Video &amp; Scheduling</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>Trust Score</Text>
                <Text style={styles.statLabel}>Safety Guarantee</Text>
              </View>
            </View>
          </View>
        </View>

        {/* MAIN SECTIONS CONTAINER */}
        <View style={styles.categoriesContainer}>
          {/* SECTION 1: How Peer-to-Peer Skill Swap Works */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Repeat size={26} color="#6366F1" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>How Peer-to-Peer Skill Swap Works</WebH2>
                <Text style={styles.categoryDesc}>
                  Our simple 3-step barter flow connects verified knowledge seekers with knowledgeable peers.
                </Text>
              </View>
            </View>

            <View style={styles.stepGrid}>
              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}>
                  <Text style={styles.stepNumberText}>1</Text>
                </View>
                <WebH3 style={styles.categoryH3}>1. Offer Your Skill &amp; Knowledge</WebH3>
                <Text style={styles.stepDesc}>
                  Create your profile and list what you are confident teaching (from Python coding to conversational Spanish or fitness workouts).
                </Text>
              </View>

              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}>
                  <Text style={styles.stepNumberText}>2</Text>
                </View>
                <WebH3 style={styles.categoryH3}>2. Request a Skill You Want to Learn</WebH3>
                <Text style={styles.stepDesc}>
                  Specify what you want to learn. Our intelligent matching engine instantly surfaces compatible partners ready to barter.
                </Text>
              </View>

              <View style={styles.stepCard}>
                <View style={styles.stepNumberBadge}>
                  <Text style={styles.stepNumberText}>3</Text>
                </View>
                <WebH3 style={styles.categoryH3}>3. Connect, Schedule &amp; Trade Skills</WebH3>
                <Text style={styles.stepDesc}>
                  Chat with your partner, agree on meeting slots, and conduct live 1-on-1 sessions inside our built-in video classroom.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 2: Popular Skill Swap Categories */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FDF2F8' }]}>
                <Sparkles size={26} color="#DB2777" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Popular Skill Swap Categories</WebH2>
                <Text style={styles.categoryDesc}>
                  High-frequency exchange pairings that our active community trades every single day.
                </Text>
              </View>
            </View>

            <View style={styles.swapComboGrid}>
              <View style={styles.comboCard}>
                <View style={styles.comboHeader}>
                  <Zap size={18} color="#6366F1" />
                  <WebH3 style={styles.categoryH3}>Tech &amp; Coding for Spoken Languages</WebH3>
                </View>
                <Text style={styles.comboDesc}>
                  Trade software development (React, Python, full-stack architectures) in exchange for conversational English, French, German, or Japanese.
                </Text>
              </View>

              <View style={styles.comboCard}>
                <View style={styles.comboHeader}>
                  <Zap size={18} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Creative Design for Marketing &amp; Business</WebH3>
                </View>
                <Text style={styles.comboDesc}>
                  Barter Figma UI/UX designs, brand identity, and video editing for SEO optimization, social media marketing, and startup strategy.
                </Text>
              </View>

              <View style={styles.comboCard}>
                <View style={styles.comboHeader}>
                  <Zap size={18} color="#059669" />
                  <WebH3 style={styles.categoryH3}>Fitness &amp; Yoga for Music &amp; Instruments</WebH3>
                </View>
                <Text style={styles.comboDesc}>
                  Trade customized home fitness workouts or daily yoga asanas for guitar chords, piano lessons, or vocal training.
                </Text>
              </View>

              <View style={styles.comboCard}>
                <View style={styles.comboHeader}>
                  <Zap size={18} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>Cooking &amp; Culinary for Photography &amp; Video</WebH3>
                </View>
                <Text style={styles.comboDesc}>
                  Exchange authentic regional cooking or artisanal baking techniques for mobile videography and camera post-production editing.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 3: Why Choose Skill Barter on Leteski? */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#ECFDF5' }]}>
                <Award size={26} color="#059669" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Why Choose Skill Barter on Leteski?</WebH2>
                <Text style={styles.categoryDesc}>
                  Experience an inclusive educational model that democratizes learning without financial constraints.
                </Text>
              </View>
            </View>

            <View style={styles.benefitsGrid}>
              <View style={styles.benefitItem}>
                <CheckCircle2 size={18} color="#059669" />
                <View style={styles.benefitContent}>
                  <WebH3 style={styles.categoryH3}>100% Cashless Knowledge Trading</WebH3>
                  <Text style={styles.benefitDesc}>
                    Learn from real practitioners without high course fees or expensive subscription models.
                  </Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <CheckCircle2 size={18} color="#059669" />
                <View style={styles.benefitContent}>
                  <WebH3 style={styles.categoryH3}>Verified Community &amp; Trust Scores</WebH3>
                  <Text style={styles.benefitDesc}>
                    Every member is evaluated based on profile verification, attendance punctuality, and peer review history.
                  </Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <CheckCircle2 size={18} color="#059669" />
                <View style={styles.benefitContent}>
                  <WebH3 style={styles.categoryH3}>Interactive Live 1-on-1 Sessions</WebH3>
                  <Text style={styles.benefitDesc}>
                    Connect face-to-face with built-in high definition video, screen sharing, and interactive whiteboard tools.
                  </Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <CheckCircle2 size={18} color="#059669" />
                <View style={styles.benefitContent}>
                  <WebH3 style={styles.categoryH3}>Fair Credit Economy &amp; Protection</WebH3>
                  <Text style={styles.benefitDesc}>
                    Earn credits whenever you complete a session teaching others, which you can spend on any other skill track.
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* SECTION 4: Swap Safety & Trust Framework */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <ShieldCheck size={26} color="#D97706" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Swap Safety &amp; Trust Framework</WebH2>
                <Text style={styles.categoryDesc}>
                  Our robust safety protocols guarantee respectful, reliable, and mutually beneficial exchanges.
                </Text>
              </View>
            </View>

            <View style={styles.safetyGrid}>
              <View style={styles.safetyCard}>
                <ShieldCheck size={24} color="#D97706" />
                <WebH3 style={styles.categoryH3}>Identity Verification &amp; Badges</WebH3>
                <Text style={styles.safetyDesc}>
                  Members verify email, mobile phone, LinkedIn, and professional credentials before starting swaps.
                </Text>
              </View>

              <View style={styles.safetyCard}>
                <HeartHandshake size={24} color="#D97706" />
                <WebH3 style={styles.categoryH3}>Peer Review &amp; Feedback System</WebH3>
                <Text style={styles.safetyDesc}>
                  Both participants leave verified 1-to-5 star ratings and reviews after every exchange session.
                </Text>
              </View>

              <View style={styles.safetyCard}>
                <Users size={24} color="#D97706" />
                <WebH3 style={styles.categoryH3}>Community Guidelines &amp; Moderator Support</WebH3>
                <Text style={styles.safetyDesc}>
                  Zero tolerance for harassment or no-shows. Our safety team acts on user reports within 24 hours.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 5: FAQs */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <HelpCircle size={26} color="#4F46E5" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Frequently Asked Questions (FAQs) About Skill Swapping</WebH2>
                <Text style={styles.categoryDesc}>
                  Everything you need to know about cashless knowledge barter on Leteski.
                </Text>
              </View>
            </View>

            <View style={styles.faqList}>
              {SWAP_FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <View key={idx} style={styles.faqItem}>
                    <TouchableOpacity
                      style={styles.faqQuestionRow}
                      onPress={() => toggleFaq(idx)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.faqQuestionText}>{faq.q}</Text>
                      {isOpen ? (
                        <ChevronDown size={20} color="#4F46E5" />
                      ) : (
                        <ChevronRight size={20} color="#64748B" />
                      )}
                    </TouchableOpacity>
                    {isOpen && (
                      <View style={styles.faqAnswerBox}>
                        <Text style={styles.faqAnswerText}>{faq.a}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* BOTTOM CTA BANNER */}
        <View style={styles.ctaBanner}>
          <WebH2 style={styles.ctaBannerTitle}>Ready to barter skills and learn for free?</WebH2>
          <Text style={styles.ctaBannerSubtitle}>
            Join thousands of peer learners on Leteski. Post what you can teach and find your perfect swap partner today.
          </Text>
          <TouchableOpacity
            style={styles.ctaBannerBtn}
            onPress={handleStartSwap}
            activeOpacity={0.9}
          >
            <Text style={styles.ctaBannerBtnText}>Start Skill Barter Now</Text>
            <ArrowRight size={18} color="#6366F1" />
          </TouchableOpacity>
        </View>

        {/* FOOTER */}
        <footer style={footerHtmlStyle}>
          <View style={styles.footerInner}>
            <View style={styles.footerMainCol}>
              <View style={styles.footerLogoRow}>
                <Image
                  source={{ uri: APP_LOGO }}
                  style={styles.footerLogoImage}
                  resizeMode="contain"
                />
                <Text style={styles.footerLogoText}>
                  Leteski<Text style={styles.logoHighlight}>.com</Text>
                </Text>
              </View>
              <Text style={styles.footerDesc}>
                Leteski is a global learning and skill-exchange platform where mentors teach what they know, earn real income, and trade knowledge with peers worldwide.
              </Text>
            </View>

            <View style={styles.footerNavCol}>
              <Text style={styles.footerColTitle}>Navigation</Text>
              <TouchableOpacity onPress={() => router.push('/teach' as any)} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Teach</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/learn' as any)} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Learn</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/swap' as any)} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Swap (Current)</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/about')} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>About Us</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/privacy')} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Privacy Policy</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/contact')} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Contact Us</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.footerBottomBar}>
            <Text style={styles.footerBottomText}>
              &copy; {new Date().getFullYear()} Leteski • Gizmoverse Private Limited. All rights reserved.
            </Text>
          </View>
        </footer>
      </ScrollView>
    </View>
  );
}

const headerHtmlStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  borderBottom: '1px solid #E2E8F0',
  position: 'sticky',
  top: 0,
  zIndex: 100,
  width: '100%',
};

const footerHtmlStyle: React.CSSProperties = {
  backgroundColor: '#0F172A',
  width: '100%',
  marginTop: 60,
};

const styles = StyleSheet.create({
  pageContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerInner: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoImage: {
    width: 38,
    height: 38,
    borderRadius: 8,
  },
  logoTextGroup: {
    flexDirection: 'column',
  },
  logoTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  logoHighlight: {
    color: '#6366F1',
  },
  logoTagline: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 1,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  navLinkItem: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  navLinkActive: {
    backgroundColor: '#EEF2FF',
  },
  navLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  navLinkTextActive: {
    color: '#6366F1',
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ctaHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#6366F1',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  ctaHeaderBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  mobileMenuBtn: {
    padding: 6,
  },
  mobileNavDropdown: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 10,
  },
  mobileNavItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  mobileNavActive: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  mobileNavText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  mobileNavTextActive: {
    color: '#6366F1',
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 0,
  },
  heroSection: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  heroContent: {
    maxWidth: 900,
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
    textAlign: 'center',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 20,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 42,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 52,
    letterSpacing: -1,
    marginBottom: 20,
  },
  heroTitleMobile: {
    fontSize: 28,
    lineHeight: 36,
  },
  heroSubtitle: {
    fontSize: 18,
    lineHeight: 28,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 32,
    maxWidth: 750,
  },
  heroBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginBottom: 44,
  },
  heroPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6366F1',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 10,
  },
  heroPrimaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroSecondaryBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
  },
  heroSecondaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    flexWrap: 'wrap',
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    width: '100%',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E2E8F0',
  },
  categoriesContainer: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 48,
    gap: 32,
  },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 28,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    marginBottom: 20,
  },
  categoryIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTitleGroup: {
    flex: 1,
  },
  categoryH2: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  categoryDesc: {
    fontSize: 14,
    lineHeight: 22,
    color: '#64748B',
  },
  stepGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16,
    marginTop: 10,
  },
  stepCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepNumberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stepNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  categoryH3: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  stepDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
  },
  swapComboGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16,
    marginTop: 10,
  },
  comboCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 18,
    borderLeftWidth: 3,
    borderLeftColor: '#6366F1',
  },
  comboHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  comboDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: '#475569',
  },
  benefitsGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16,
    marginTop: 10,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
  },
  benefitContent: {
    flex: 1,
  },
  benefitDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
    marginTop: 2,
  },
  safetyGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16,
    marginTop: 10,
  },
  safetyCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'flex-start',
  },
  safetyDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
    marginTop: 4,
  },
  faqList: {
    marginTop: 10,
    gap: 12,
  },
  faqItem: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    overflow: 'hidden',
  },
  faqQuestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#F8FAFC',
  },
  faqQuestionText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
    paddingRight: 10,
  },
  faqAnswerBox: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  faqAnswerText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#475569',
  },
  ctaBanner: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: '#6366F1',
    borderRadius: 20,
    paddingVertical: 50,
    paddingHorizontal: 30,
    alignItems: 'center',
    textAlign: 'center',
    marginBottom: 40,
  },
  ctaBannerTitle: {
    fontSize: 30,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
  },
  ctaBannerSubtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: '#E0E7FF',
    textAlign: 'center',
    maxWidth: 620,
    marginBottom: 28,
  },
  ctaBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 10,
  },
  ctaBannerBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#6366F1',
  },
  footerInner: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 32,
  },
  footerMainCol: {
    maxWidth: 420,
  },
  footerLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  footerLogoImage: {
    width: 32,
    height: 32,
    borderRadius: 6,
  },
  footerLogoText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  footerDesc: {
    fontSize: 14,
    lineHeight: 22,
    color: '#94A3B8',
  },
  footerNavCol: {
    minWidth: 160,
  },
  footerColTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  footerLink: {
    paddingVertical: 6,
  },
  footerLinkText: {
    fontSize: 14,
    color: '#94A3B8',
  },
  footerBottomBar: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  footerBottomText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
});
