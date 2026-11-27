import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  useWindowDimensions,
  Platform,
  Linking,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import {
  Code,
  Palette,
  Languages,
  Activity,
  Dumbbell,
  Brain,
  Leaf,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  ArrowRight,
  Star,
  Shield,
  Users,
  Award,
  DollarSign,
  Sparkles,
  Compass,
  Menu,
  X,
  BookOpen,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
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

const TEACH_FAQS = [
  {
    q: 'How do I start teaching on Leteski?',
    a: 'Sign up for a free Leteski account, complete your profile verification, and list the skills or courses you offer. You can choose to teach paid classes, offer 1-on-1 private tuition, or exchange skills with peer learners without money.',
  },
  {
    q: 'How do teacher payouts work?',
    a: 'For paid classes and private sessions, earnings are credited directly to your Leteski wallet. You can request payouts directly to your verified bank account or UPI ID with 100% transparent tracking.',
  },
  {
    q: 'Can I both teach for money and exchange skills for free?',
    a: 'Yes! Leteski is a hybrid platform. You can offer paid courses while also participating in 100% cashless skill exchanges where you trade your knowledge for skills you want to learn from others.',
  },
  {
    q: 'Do I need formal teaching certifications to teach?',
    a: 'Anyone with demonstrated expertise, practical skills, or professional experience is welcome. Uploading recognized degrees or industry certificates boosts your Trust Score and attracts more students.',
  },
  {
    q: 'How are live classes and lessons conducted?',
    a: 'Leteski has a built-in high-definition video calling classroom with screen sharing, messaging, and scheduling. No third-party video apps are required.',
  },
];

const TEACH_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://leteski.com/teach#webpage',
  url: 'https://leteski.com/teach',
  name: 'Teach on Leteski – Make a Living Teaching Online & Share Your Skills',
  description:
    'Make a living by teaching the largest community of learners worldwide. Teach technology, foreign languages, creative arts, physical education, psychology, and sustainability on Leteski.',
  publisher: {
    '@type': 'EducationalOrganization',
    name: 'LETESKI',
    url: 'https://leteski.com/',
  },
  mainEntity: {
    '@type': 'FAQPage',
    mainEntity: TEACH_FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  },
};

export default function TeachScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { width: windowWidth } = useWindowDimensions();
  const isMobile = windowWidth < 800;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const handleStartTeaching = () => {
    if (isAuthenticated) {
      router.push('/add-skill');
    } else {
      router.push('/login');
    }
  };

  return (
    <View style={styles.pageContainer}>
      <Head>
        <title>Teach on Leteski – Make a Living Teaching Online &amp; Share Your Skills</title>
        <meta
          name="description"
          content="Make a living by teaching the largest community of learners worldwide. Teach programming, languages, arts, fitness, psychology and more on Leteski."
        />
        <meta
          name="keywords"
          content="teach online, coding teachers, language teachers, hindi teacher, english teacher, french teacher, yoga teacher, online tutoring, earn teaching, skill exchange"
        />
        <link rel="canonical" href="https://leteski.com/teach" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(TEACH_SCHEMA) }}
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
              <Text style={styles.logoTagline}>TEACH &amp; EARN</Text>
            </View>
          </TouchableOpacity>

          {/* Desktop Nav */}
          {!isMobile && (
            <View style={styles.navLinks}>
              <TouchableOpacity
                style={[styles.navLinkItem, styles.navLinkActive]}
                onPress={() => router.push('/teach' as any)}
              >
                <Text style={[styles.navLinkText, styles.navLinkTextActive]}>Teach</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/learn' as any)}
              >
                <Text style={styles.navLinkText}>Learn</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navLinkItem}
                onPress={() => router.push('/swap' as any)}
              >
                <Text style={styles.navLinkText}>Swap</Text>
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
              onPress={handleStartTeaching}
              activeOpacity={0.85}
            >
              <DollarSign size={16} color="#FFFFFF" />
              <Text style={styles.ctaHeaderBtnText}>Start Teaching</Text>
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
              style={[styles.mobileNavItem, styles.mobileNavActive]}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/teach' as any);
              }}
            >
              <Text style={[styles.mobileNavText, styles.mobileNavTextActive]}>Teach (Current)</Text>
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
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/swap' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Swap</Text>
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
              <Sparkles size={14} color="#4F46E5" />
              <Text style={styles.heroBadgeText}>TEACH ON LETESKI • EARN OR EXCHANGE</Text>
            </View>

            {/* H1 Tag */}
            <WebH1 style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>
              Make a living by teaching the largest community of learners worldwide
            </WebH1>

            <Text style={styles.heroSubtitle}>
              Monetize your expertise, host live 1-on-1 sessions, launch group classes, or exchange
              skills with ambitious peers worldwide. Keep 100% control of your schedule and pricing.
            </Text>

            <View style={styles.heroBtnRow}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={handleStartTeaching}
                activeOpacity={0.85}
              >
                <Text style={styles.heroPrimaryBtnText}>Start Teaching Today</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                onPress={() => router.push('/swap' as any)}
                activeOpacity={0.85}
              >
                <Text style={styles.heroSecondaryBtnText}>Explore Skill Barter</Text>
              </TouchableOpacity>
            </View>

            {/* Stats row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>10,000+</Text>
                <Text style={styles.statLabel}>Active Learners</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>100%</Text>
                <Text style={styles.statLabel}>Secure Payouts</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>4.9/5</Text>
                <Text style={styles.statLabel}>Teacher Satisfaction</Text>
              </View>
            </View>
          </View>
        </View>

        {/* MAIN CATEGORIES SECTIONS */}
        <View style={styles.categoriesContainer}>
          {/* SECTION 1: Technology & Development */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Code size={26} color="#4F46E5" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Technology &amp; Development</WebH2>
                <Text style={styles.categoryDesc}>
                  Teach high-demand software engineering, coding languages, cloud infrastructure, and modern development frameworks.
                </Text>
              </View>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#4F46E5" />
                <WebH3 style={styles.categoryH3}>Programming and Coding Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Mentor students in Python, JavaScript, TypeScript, React, Next.js, Node.js, C++, Java, Rust, Cloud Architectures, DevOps, and Data Structures. Help learners build real-world portfolios and pass technical interviews.
              </Text>
              <View style={styles.tagWrap}>
                {['Python', 'React & Web Dev', 'Full-Stack Coding', 'System Design', 'Algorithms', 'Cloud Computing'].map((tag) => (
                  <View key={tag} style={styles.tagPill}>
                    <Text style={styles.tagPillText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* SECTION 2: Creative Arts & Design */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FDF2F8' }]}>
                <Palette size={26} color="#DB2777" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Creative Arts &amp; Design</WebH2>
                <Text style={styles.categoryDesc}>
                  Share visual creativity, UI/UX methodologies, fine arts, and digital animation with aspiring designers worldwide.
                </Text>
              </View>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#DB2777" />
                <WebH3 style={styles.categoryH3}>Graphic &amp; Digital Design Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Teach UI/UX design in Figma, branding, logo creation, Adobe Photoshop, Illustrator, visual storytelling, and design systems for mobile and web apps.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#DB2777" />
                <WebH3 style={styles.categoryH3}>Drawing, Painting &amp; Fine Arts Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Instruct students in watercolor, acrylics, oil painting, pencil sketching, character illustration, and portrait drawing.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#DB2777" />
                <WebH3 style={styles.categoryH3}>Photography, Video Editing &amp; Animation Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Guide creators in Premiere Pro, After Effects, DaVinci Resolve, lighting techniques, camera framing, and 3D modeling in Blender.
              </Text>
            </View>
          </View>

          {/* SECTION 3: Foreign & Regional Language Teachers */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#ECFDF5' }]}>
                <Languages size={26} color="#059669" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Foreign &amp; Regional Language Teachers</WebH2>
                <Text style={styles.categoryDesc}>
                  Connect with learners seeking fluency in Indian languages, major global languages, and accessible sign communication.
                </Text>
              </View>
            </View>

            <View style={styles.languageGrid}>
              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>Hindi Teacher</WebH3>
                <Text style={styles.langItemText}>Conversational Hindi, Devnagari script, everyday dialogue, and literature for beginners to advanced speakers.</Text>
              </View>

              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>Urdu Teacher</WebH3>
                <Text style={styles.langItemText}>Nastaliq script, Urdu prose, poetic meter, grammar, and conversational eloquence.</Text>
              </View>

              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>English Teacher</WebH3>
                <Text style={styles.langItemText}>Spoken English fluency, IELTS &amp; TOEFL exam coaching, business communication, and accent refinement.</Text>
              </View>

              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>Punjabi Teacher</WebH3>
                <Text style={styles.langItemText}>Gurmukhi reading and writing, everyday cultural phrasing, and conversational spoken Punjabi.</Text>
              </View>

              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>French Teacher</WebH3>
                <Text style={styles.langItemText}>DELF/DALF exam preparation, French grammar, pronunciation, and Parisian conversational mastery.</Text>
              </View>

              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>German Teacher</WebH3>
                <Text style={styles.langItemText}>Goethe-Institut certification preparation (A1 to C1 levels), syntax, sentence structure, and career German.</Text>
              </View>

              <View style={styles.langItemCard}>
                <WebH3 style={styles.categoryH3}>Sign Language Teachers</WebH3>
                <Text style={styles.langItemText}>Indian Sign Language (ISL), American Sign Language (ASL), inclusive communication, and deaf culture awareness.</Text>
              </View>
            </View>
          </View>

          {/* SECTION 4: Sports & Specialized Physical */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <Activity size={26} color="#D97706" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Sports &amp; Specialized Physical</WebH2>
                <Text style={styles.categoryDesc}>
                  Coach discipline, body conditioning, mobility, and competitive physical skills through live sessions.
                </Text>
              </View>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#D97706" />
                <WebH3 style={styles.categoryH3}>Yoga Teacher</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Teach Hatha, Ashtanga, Vinyasa Flow, Yin Yoga, Pranayama breathwork, and meditative mindfulness for mental and physical wellness.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#D97706" />
                <WebH3 style={styles.categoryH3}>Gymnastics Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Instruct in acrobatic flexibility, core stability, balance drills, calisthenics, tumbling, and competitive gymnastics forms.
              </Text>
            </View>
          </View>

          {/* SECTION 5: Physical Education */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEE2E2' }]}>
                <Dumbbell size={26} color="#DC2626" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Physical Education</WebH2>
                <Text style={styles.categoryDesc}>
                  Provide tailored fitness training, strength programming, athlete development, and lifestyle nutrition coaching.
                </Text>
              </View>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#DC2626" />
                <WebH3 style={styles.categoryH3}>Fitness &amp; Personal Training Coaches</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Design progressive home and gym workout regimens, high-intensity interval training (HIIT), and cardio endurance programs.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#DC2626" />
                <WebH3 style={styles.categoryH3}>Strength &amp; Weight Training Instructors</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Teach powerlifting fundamentals, safe biomechanics, hypertrophy training, and progressive overload principles.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#DC2626" />
                <WebH3 style={styles.categoryH3}>Sports &amp; Athletic Conditioning Mentors</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Train speed, agility, hand-eye coordination, and tactical discipline for football, cricket, badminton, basketball, and track sports.
              </Text>
            </View>
          </View>

          {/* SECTION 6: Psychology & Behavioral Science Teachers */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#F3E8FF' }]}>
                <Brain size={26} color="#9333EA" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Psychology &amp; Behavioral Science Teachers</WebH2>
                <Text style={styles.categoryDesc}>
                  Educate students on cognitive frameworks, learning theories, emotional resilience, and human development.
                </Text>
              </View>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#9333EA" />
                <WebH3 style={styles.categoryH3}>Psychology Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Cover introductory and advanced general psychology, cognitive neuroscience, social psychology, and behavioral theories.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#9333EA" />
                <WebH3 style={styles.categoryH3}>Educational Psychology Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Mentor future educators in pedagogical frameworks, student motivation, learning disabilities, and classroom behavior management.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#9333EA" />
                <WebH3 style={styles.categoryH3}>Child Development Teachers</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Guide parents and professionals in early childhood milestones, emotional regulation, attachment theory, and adolescent psychology.
              </Text>
            </View>
          </View>

          {/* SECTION 7: Environmental Science & Sustainability Teachers */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#ECFDF5' }]}>
                <Leaf size={26} color="#059669" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Environmental Science &amp; Sustainability Teachers</WebH2>
                <Text style={styles.categoryDesc}>
                  Empower global learners with critical environmental literacy, conservation strategies, and eco-friendly solutions.
                </Text>
              </View>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#059669" />
                <WebH3 style={styles.categoryH3}>Climate Science &amp; Ecology Mentors</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Teach climate policy, biodiversity conservation, ecological modeling, and carbon footprint reduction strategies.
              </Text>
            </View>

            <View style={styles.subCategoryBlock}>
              <View style={styles.subCategoryHead}>
                <CheckCircle2 size={18} color="#059669" />
                <WebH3 style={styles.categoryH3}>Sustainable Living &amp; Renewable Energy Mentors</WebH3>
              </View>
              <Text style={styles.subCategoryText}>
                Instruct in solar power systems, permaculture, waste management, green architecture, and circular economy fundamentals.
              </Text>
            </View>
          </View>

          {/* SECTION 8: FAQs */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <HelpCircle size={26} color="#4F46E5" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Frequently Asked Questions (FAQs)</WebH2>
                <Text style={styles.categoryDesc}>
                  Answers to the most common questions about teaching, earning, and sharing skills on Leteski.
                </Text>
              </View>
            </View>

            <View style={styles.faqList}>
              {TEACH_FAQS.map((faq, idx) => {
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
          <WebH2 style={styles.ctaBannerTitle}>Ready to teach and make a global impact?</WebH2>
          <Text style={styles.ctaBannerSubtitle}>
            Join thousands of verified teachers on Leteski. Create your first listing in under 2 minutes.
          </Text>
          <TouchableOpacity
            style={styles.ctaBannerBtn}
            onPress={handleStartTeaching}
            activeOpacity={0.9}
          >
            <Text style={styles.ctaBannerBtnText}>Get Started as a Teacher</Text>
            <ArrowRight size={18} color="#4F46E5" />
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
                <Text style={styles.footerLinkText}>Teach (Current)</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/learn' as any)} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Learn</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/swap' as any)} style={styles.footerLink}>
                <Text style={styles.footerLinkText}>Swap</Text>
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
    color: '#4F46E5',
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
    color: '#4F46E5',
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
    backgroundColor: '#4F46E5',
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
    color: '#4F46E5',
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
    color: '#4F46E5',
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
    backgroundColor: '#4F46E5',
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
  subCategoryBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 18,
    marginTop: 14,
    borderLeftWidth: 3,
    borderLeftColor: '#4F46E5',
  },
  subCategoryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  categoryH3: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  subCategoryText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#475569',
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tagPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4338CA',
  },
  languageGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 14,
    marginTop: 10,
  },
  langItemCard: {
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  langItemText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
    marginTop: 6,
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
    backgroundColor: '#4F46E5',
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
    color: '#4F46E5',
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
