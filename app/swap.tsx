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
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Menu,
  X,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  Code,
  Languages,
  Activity,
  Dumbbell,
  Palette,
  UtensilsCrossed,
  HeartHandshake,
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
    q: 'How does skill swapping work on Leteski?',
    a: 'You list what you can teach and choose what you want to learn. Our matching algorithm connects you with compatible partners. Once both agree to an exchange proposal, you schedule sessions and learn from each other via built-in live video calls — without any money changing hands.',
  },
  {
    q: 'Is skill swapping really 100% cashless?',
    a: 'Yes! Skill swapping on Leteski is completely free of money. You trade your time, skills, and knowledge in return for another member teaching you what they know.',
  },
  {
    q: 'What if someone does not show up for a scheduled exchange?',
    a: 'Leteski tracks attendance and punctuality through our Trust Score system. If an exchange partner misses a scheduled session without advance notice, their Trust Score is penalized, and you can easily reschedule or match with another partner.',
  },
  {
    q: 'What is the Trust Score and how does it protect users?',
    a: 'The Trust Score measures profile verifications (identity, email, LinkedIn), exchange completion history, and real ratings from previous partners to ensure everyone trades skills in a safe, accountable community.',
  },
  {
    q: 'Can I swap multiple different skills with different people?',
    a: 'Yes! You can list multiple skills you are able to teach (e.g. Python coding, yoga, and conversational Hindi) and exchange them with different learners across the platform.',
  },
];

const SWAP_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://leteski.com/swap#webpage',
  url: 'https://leteski.com/swap',
  name: 'Exchange Skills, Not Money – Learn Together | Leteski',
  description:
    'Exchange Skills, Not Money – Learn Together on Leteski. Trade technology, languages, sports, creative arts, physical education, and cooking skills through peer-to-peer barter.',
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
        <title>Exchange Skills, Not Money – Learn Together | Leteski</title>
        <meta
          name="description"
          content="Exchange Skills, Not Money – Learn Together on Leteski. Trade technology, languages, sports, creative arts, physical education, and cooking skills without money."
        />
        <meta
          name="keywords"
          content="exchange skills, skill barter, learn together, peer to peer learning, cashless skill exchange, coding barter, language exchange, leteski"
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
              <Text style={styles.heroBadgeText}>100% CASHLESS SKILL EXCHANGE</Text>
            </View>

            {/* H1 Tag (46 characters) */}
            <WebH1 style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>
              Exchange Skills, Not Money – Learn Together
            </WebH1>

            <Text style={styles.heroSubtitle}>
              Connect with peer learners across tech, languages, creative arts, physical fitness, and cooking.
              Trade your knowledge for someone else's — free, collaborative, and empowering.
            </Text>

            <View style={styles.heroBtnRow}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={handleStartSwap}
                activeOpacity={0.85}
              >
                <Text style={styles.heroPrimaryBtnText}>Start a Skill Swap</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                onPress={() => router.push('/(tabs)/explore' as any)}
                activeOpacity={0.85}
              >
                <Text style={styles.heroSecondaryBtnText}>Explore Available Skills</Text>
              </TouchableOpacity>
            </View>

            {/* Quick Stats */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>100%</Text>
                <Text style={styles.statLabel}>Cashless Learning</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>1-on-1</Text>
                <Text style={styles.statLabel}>Video Classrooms</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>Verified</Text>
                <Text style={styles.statLabel}>Trust Scores</Text>
              </View>
            </View>
          </View>
        </View>

        {/* MAIN SECTIONS CONTAINER */}
        <View style={styles.categoriesContainer}>
          {/* SECTION 1: Exchange Skills in Technology & Development */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Code size={26} color="#4F46E5" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Exchange Skills in Technology &amp; Development</WebH2>
                <Text style={styles.categoryDesc}>
                  Trade programming, artificial intelligence, web development, and digital software skills with fellow builders.
                </Text>
              </View>
            </View>

            <View style={styles.subGrid}>
              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Programming &amp; Coding</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Barter expertise in Python, JavaScript, TypeScript, C++, Java, Rust, algorithm optimization, and interview problem solving.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Artificial Intelligence &amp; Machine Learning</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade knowledge in prompt engineering, LLMs, neural networks, PyTorch, model fine-tuning, and predictive data science.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Web &amp; App Development</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Exchange frontend and backend development in React, Next.js, Node.js, Express, React Native mobile apps, and database design.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Computer Applications &amp; Digital Skills</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Swap skills in advanced Excel formulas, Google Workspace automation, cybersecurity basics, and productivity tooling.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 2: Exchange Foreign & Regional Language Skills */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#ECFDF5' }]}>
                <Languages size={26} color="#059669" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Exchange Foreign &amp; Regional Language Skills</WebH2>
                <Text style={styles.categoryDesc}>
                  Practice conversational fluency directly with native speakers through mutual language exchange sessions.
                </Text>
              </View>
            </View>

            <View style={styles.subGrid}>
              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>Indian &amp; Regional Languages</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade everyday conversation, script writing, and cultural idioms in Hindi, Urdu, Punjabi, Tamil, Telugu, Bengali, and Marathi.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>Foreign Languages</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Exchange conversational practice in French, German, Spanish, Japanese, Mandarin Chinese, and Italian with global peers.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>English Language &amp; Communication</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Swap IELTS &amp; TOEFL study preparation, corporate English communication, public speaking confidence, and accent neutralisation.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>Sign Languages</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Learn and trade Indian Sign Language (ISL) and American Sign Language (ASL) for inclusive non-verbal communication.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 3: Exchange Sports & Specialized Physical Activity Skills */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <Activity size={26} color="#D97706" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Exchange Sports &amp; Specialized Physical Activity Skills</WebH2>
                <Text style={styles.categoryDesc}>
                  Trade bodily discipline, athletic agility, self-defence, and mindful physical conditioning with passionate practitioners.
                </Text>
              </View>
            </View>

            <View style={styles.subGrid}>
              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Martial Arts &amp; Self-Defence</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Exchange tactical self-defence drills, Karate katas, Taekwondo kicks, Krav Maga responses, and boxing fundamentals.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Yoga &amp; Meditation</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade Hatha and Vinyasa Flow asana corrections, restorative Yin yoga routines, Pranayama breath control, and daily meditation.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Gymnastics &amp; Acrobatics</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Swap mobility drills, handstand balance methods, calisthenics bodyweight conditioning, and acrobatic flexibility.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Dance &amp; Movement Activities</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade choreography in Contemporary, Hip-Hop, Salsa footwork, Indian classical dances (Kathak, Bharatanatyam), and Zumba.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 4: Exchange Physical Education Skills */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEE2E2' }]}>
                <Dumbbell size={26} color="#DC2626" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Exchange Physical Education Skills</WebH2>
                <Text style={styles.categoryDesc}>
                  Share personalized fitness regimens, strength coaching, athletic drills, and nutritional wellness protocols.
                </Text>
              </View>
            </View>

            <View style={styles.subGrid}>
              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Fitness &amp; Personal Training</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade customized home and gym workout routines, HIIT circuits, stamina training, and fat loss strategies.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Strength &amp; Weight Training</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Swap form critiques on compound barbell lifts (squat, bench press, deadlift), hypertrophy principles, and progressive overload.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Sports &amp; Athletic Training</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Barter athletic drill techniques, sprint speed mechanics, and sport-specific tactical training for cricket, football, and badminton.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Health, Nutrition &amp; Wellness</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade dietary planning frameworks, macronutrient balancing, healthy meal preparation, and lifestyle recovery habits.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 5: Exchange Creative Arts & Design Skills */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FDF2F8' }]}>
                <Palette size={26} color="#DB2777" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Exchange Creative Arts &amp; Design Skills</WebH2>
                <Text style={styles.categoryDesc}>
                  Trade visual imagination, fine art methods, UI/UX aesthetics, and digital media production with other artists.
                </Text>
              </View>
            </View>

            <View style={styles.subGrid}>
              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Drawing, Painting &amp; Sketching</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Swap pencil shading techniques, portrait sketching, watercolor blending, acrylics on canvas, and digital character illustration.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Graphic &amp; Digital Designing</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Barter Figma UI/UX prototyping, brand identity design, logo creation, vector art in Adobe Illustrator, and Photoshop edits.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Fashion &amp; Textile Designing</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade pattern making methods, fashion illustration, fabric dyeing concepts, and bespoke tailoring practices.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Photography, Video Editing &amp; Animation</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Exchange camera composition tips, Premiere Pro &amp; DaVinci Resolve editing workflows, and 3D modeling in Blender.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 6: Exchange Cooking & Culinary Arts Skills */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FFF7ED' }]}>
                <UtensilsCrossed size={26} color="#EA580C" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Exchange Cooking &amp; Culinary Arts Skills</WebH2>
                <Text style={styles.categoryDesc}>
                  Trade authentic home recipes, artisanal baking, world cuisines, and gourmet dessert plating.
                </Text>
              </View>
            </View>

            <View style={styles.subGrid}>
              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>Cooking &amp; Food Preparation</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Swap essential kitchen knife skills, classic mother sauces, regional Indian homestyle cooking, and efficient meal prep methods.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>Baking &amp; Cake Making</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Trade sourdough bread baking, laminated pastry dough, French macarons, layered sponge cakes, and fondant sculpting.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>International Cuisines</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Barter regional culinary secrets: authentic Italian pasta, Pan-Asian stir-fries, Mexican street food, and Mediterranean delicacies.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>Desserts &amp; Food Decoration</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Exchange chocolate tempering techniques, gourmet restaurant plating presentation, confectioneries, and food styling for social media.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 7: How Does Skill Swapping Work on Leteski? */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Repeat size={26} color="#6366F1" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>How Does Skill Swapping Work on Leteski?</WebH2>
                <Text style={styles.categoryDesc}>
                  Our seamless 4-step barter framework makes knowledge exchange simple, transparent, and rewarding.
                </Text>
              </View>
            </View>

            <View style={styles.howItWorksGrid}>
              <View style={styles.howStepCard}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>1</Text>
                </View>
                <WebH3 style={styles.categoryH3}>Share the Skills You Can Teach</WebH3>
                <Text style={styles.howStepText}>
                  List the skills, tools, or subjects you feel comfortable sharing with others — from coding languages to spoken English or yoga.
                </Text>
              </View>

              <View style={styles.howStepCard}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>2</Text>
                </View>
                <WebH3 style={styles.categoryH3}>Choose the Skills You Want to Learn</WebH3>
                <Text style={styles.howStepText}>
                  Browse or search what you want to learn next. Specify your current proficiency level and learning goals.
                </Text>
              </View>

              <View style={styles.howStepCard}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>3</Text>
                </View>
                <WebH3 style={styles.categoryH3}>Find Someone With Matching Learning Interests</WebH3>
                <Text style={styles.howStepText}>
                  Our matching engine discovers peers who want what you can teach and can teach what you want. Send a swap proposal with one tap.
                </Text>
              </View>

              <View style={styles.howStepCard}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>4</Text>
                </View>
                <WebH3 style={styles.categoryH3}>Exchange Knowledge Without Exchanging Money</WebH3>
                <Text style={styles.howStepText}>
                  Connect via built-in video calls, schedule flexible sessions, and learn together completely cashless!
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 8: Frequently Asked Questions (FAQs) */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <HelpCircle size={26} color="#4F46E5" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Frequently Asked Questions (FAQs)</WebH2>
                <Text style={styles.categoryDesc}>
                  Got questions about skill barter? Here is everything you need to know about cashless peer learning on Leteski.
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
          <WebH2 style={styles.ctaBannerTitle}>Exchange Skills, Not Money – Learn Together</WebH2>
          <Text style={styles.ctaBannerSubtitle}>
            Join thousands of active learners trading knowledge worldwide. Post your skill offer and start learning today.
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
  subGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16,
  },
  subItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 18,
    borderLeftWidth: 3,
    borderLeftColor: '#6366F1',
  },
  subItemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  categoryH3: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  subItemText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#475569',
  },
  howItWorksGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: 16,
    marginTop: 10,
  },
  howStepCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stepBadgeText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  howStepText: {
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
