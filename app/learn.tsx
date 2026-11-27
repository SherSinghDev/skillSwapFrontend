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
  Code,
  Languages,
  Activity,
  Dumbbell,
  Palette,
  UtensilsCrossed,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Menu,
  X,
  Search,
  BookOpen,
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

const LEARN_FAQS = [
  {
    q: 'How can I find the right mentor or tutor on Leteski?',
    a: 'You can browse tutors by category, ratings, location, and teaching language. View verified certifications, reviews from past students, and Trust Scores to choose the best match for your learning goals.',
  },
  {
    q: 'Can I learn skills for free on Leteski?',
    a: 'Absolutely! Through our Skill Swap barter feature, you can offer to teach something you know in exchange for learning from another member without spending any money.',
  },
  {
    q: 'How do live 1-on-1 and group classes work?',
    a: 'Once you book or exchange a class, sessions are scheduled on your calendar. You attend live interactive video sessions directly inside the Leteski web or mobile app with screen sharing and chat.',
  },
  {
    q: 'Do I get a certificate after completing a course or skill track?',
    a: 'Yes, verified mentors can issue digital certificates of completion with unique verification IDs that you can showcase on your LinkedIn and professional resume.',
  },
  {
    q: 'What if I need to reschedule a learning session?',
    a: 'You can easily communicate with your tutor or swap partner via Leteski chat and reschedule sessions anytime up to 2 hours before the scheduled start.',
  },
];

const LEARN_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://leteski.com/learn#webpage',
  url: 'https://leteski.com/learn',
  name: 'Learn In-Demand Skills – Expert Tutors & Peer Learning on Leteski',
  description:
    'Learn In-Demand Skills from Verified Mentors & Peer Teachers. Master coding, artificial intelligence, foreign languages, creative design, sports, fitness, and culinary arts.',
  publisher: {
    '@type': 'EducationalOrganization',
    name: 'LETESKI',
    url: 'https://leteski.com/',
  },
  mainEntity: {
    '@type': 'FAQPage',
    mainEntity: LEARN_FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  },
};

export default function LearnScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { width: windowWidth } = useWindowDimensions();
  const isMobile = windowWidth < 800;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const handleStartLearning = () => {
    if (isAuthenticated) {
      router.push('/(tabs)/explore');
    } else {
      router.push('/login');
    }
  };

  return (
    <View style={styles.pageContainer}>
      <Head>
        <title>Learn Skills Online – Expert Tutors &amp; Peer Mentors on Leteski</title>
        <meta
          name="description"
          content="Learn in-demand skills from verified mentors and peer teachers. Master technology, foreign languages, creative arts, physical education, and culinary arts on Leteski."
        />
        <meta
          name="keywords"
          content="learn coding, python courses, foreign languages, learn french, yoga classes, graphic design, culinary classes, online learning, skill exchange, peer learning"
        />
        <link rel="canonical" href="https://leteski.com/learn" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(LEARN_SCHEMA) }}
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
              <Text style={styles.logoTagline}>LEARN &amp; GROW</Text>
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
                style={[styles.navLinkItem, styles.navLinkActive]}
                onPress={() => router.push('/learn' as any)}
              >
                <Text style={[styles.navLinkText, styles.navLinkTextActive]}>Learn</Text>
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
              onPress={handleStartLearning}
              activeOpacity={0.85}
            >
              <Search size={16} color="#FFFFFF" />
              <Text style={styles.ctaHeaderBtnText}>Find a Tutor</Text>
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
              style={[styles.mobileNavItem, styles.mobileNavActive]}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/learn' as any);
              }}
            >
              <Text style={[styles.mobileNavText, styles.mobileNavTextActive]}>Learn (Current)</Text>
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
              <Sparkles size={14} color="#059669" />
              <Text style={styles.heroBadgeText}>LIVE SESSIONS &amp; 1-ON-1 MENTORSHIP</Text>
            </View>

            {/* H1 Tag */}
            <WebH1 style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>
              Learn In-Demand Skills from Verified Mentors &amp; Peer Teachers
            </WebH1>

            <Text style={styles.heroSubtitle}>
              Master software engineering, spoken languages, visual arts, competitive sports, and culinary arts.
              Choose between expert paid classes or free peer skill exchanges.
            </Text>

            <View style={styles.heroBtnRow}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={handleStartLearning}
                activeOpacity={0.85}
              >
                <Text style={styles.heroPrimaryBtnText}>Explore All Courses</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                onPress={() => router.push('/swap' as any)}
                activeOpacity={0.85}
              >
                <Text style={styles.heroSecondaryBtnText}>Trade Skills Free (Barter)</Text>
              </TouchableOpacity>
            </View>

            {/* Feature Highlights */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>500+</Text>
                <Text style={styles.statLabel}>Specialized Subjects</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>1-on-1</Text>
                <Text style={styles.statLabel}>Interactive Video</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>Verified</Text>
                <Text style={styles.statLabel}>Tutor Backgrounds</Text>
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
                  Build competitive engineering capabilities from fundamentals to cutting-edge artificial intelligence.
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
                  Learn Python, JavaScript, TypeScript, C++, Java, Rust, Go, object-oriented design, algorithms, and technical interview problem solving.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Artificial Intelligence &amp; Machine Learning</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Explore prompt engineering, Large Language Models (LLMs), neural networks, PyTorch, TensorFlow, computer vision, and predictive analytics.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Web &amp; App Development</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Build responsive full-stack applications with React, Next.js, Node.js, Express, React Native mobile apps, and REST/GraphQL APIs.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#4F46E5" />
                  <WebH3 style={styles.categoryH3}>Computer Applications &amp; Digital Skills</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Master advanced Microsoft Excel, Google Sheets, cloud productivity software, cybersecurity fundamentals, and automation workflows.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 2: Foreign & Regional Languages */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#ECFDF5' }]}>
                <Languages size={26} color="#059669" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Foreign &amp; Regional Languages</WebH2>
                <Text style={styles.categoryDesc}>
                  Achieve native fluency, pass international language certifications, and unlock global communication.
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
                  Learn Hindi, Urdu, Punjabi, Tamil, Telugu, Bengali, Marathi, and Gujarati from native regional speakers.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>Foreign Languages</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Coaching for French (DELF), German (Goethe-Zertifikat), Spanish (DELE), Japanese (JLPT), Mandarin Chinese, and Italian.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>English Language &amp; Communication</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  IELTS &amp; TOEFL preparation, business English, public speaking, accent neutralisation, and professional email correspondence.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#059669" />
                  <WebH3 style={styles.categoryH3}>Sign Languages</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Master Indian Sign Language (ISL) and American Sign Language (ASL) for inclusive personal and professional communication.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 3: Sports & Specialized Physical Activities */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <Activity size={26} color="#D97706" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Sports &amp; Specialized Physical Activities</WebH2>
                <Text style={styles.categoryDesc}>
                  Develop flexibility, martial discipline, acrobatic coordination, and rhythmic movement skills.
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
                  Learn practical self-defence tactics, Karate, Taekwondo, Krav Maga, Boxing basics, and situational awareness.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Yoga &amp; Meditation</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Daily guided Hatha and Vinyasa asanas, stress-relieving breathwork (Pranayama), posture alignment, and deep mindfulness.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Gymnastics &amp; Acrobatics</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Train core mobility, calisthenics, handstands, splits, body balance drills, and athletic tumbling sequences.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#D97706" />
                  <WebH3 style={styles.categoryH3}>Dance &amp; Movement Activities</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Instruction in Contemporary, Hip-Hop, Salsa, Kathak, Bharatanatyam, and aerobic Zumba dance fitness.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 4: Physical Education */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FEE2E2' }]}>
                <Dumbbell size={26} color="#DC2626" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Physical Education</WebH2>
                <Text style={styles.categoryDesc}>
                  Achieve optimal physical health with tailored workout plans, athletic conditioning, and nutritional science.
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
                  One-on-one virtual coaching for fat loss, cardiovascular stamina, HIIT circuits, and functional bodyweight routines.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Strength &amp; Weight Training</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Master compound barbell mechanics (deadlift, squat, bench), hypertrophy principles, and injury prevention techniques.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Sports &amp; Athletic Training</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Sport-specific conditioning for cricket, football, badminton, tennis, basketball, and sprinting agility.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DC2626" />
                  <WebH3 style={styles.categoryH3}>Health, Nutrition &amp; Wellness</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Personalized macronutrient guidance, sustainable dietary habits, sleep optimization, and recovery protocols.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 5: Creative Arts & Design */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FDF2F8' }]}>
                <Palette size={26} color="#DB2777" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Creative Arts &amp; Design</WebH2>
                <Text style={styles.categoryDesc}>
                  Unleash your artistic expression and build a standout visual portfolio in fine arts and digital media.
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
                  Master realistic pencil sketching, oil paints, watercolors, acrylics, manga illustration, and anatomical figure drawing.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Graphic &amp; Digital Designing</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Learn Figma UI/UX, brand identity design, typography, Adobe Illustrator vector art, and Photoshop manipulation.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Fashion &amp; Textile Designing</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Pattern drafting, fabric selection, garment sketching, sustainable fashion design, and bespoke stitching techniques.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#DB2777" />
                  <WebH3 style={styles.categoryH3}>Photography, Video Editing &amp; Animation</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Cinematic composition, lighting setups, Premiere Pro, DaVinci color grading, After Effects motion graphics, and Blender 3D.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 6: Cooking & Culinary Arts */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#FFF7ED' }]}>
                <UtensilsCrossed size={26} color="#EA580C" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Cooking &amp; Culinary Arts</WebH2>
                <Text style={styles.categoryDesc}>
                  Learn kitchen knife skills, artisanal baking, gourmet presentation, and international gastronomy from culinary chefs.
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
                  Knife mastery, classic sauces, stocks, batch meal planning, regional homestyle cooking, and food safety standards.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>Baking &amp; Cake Making</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Sourdough bread fermentation, French viennoiserie, sponge cakes, macarons, piping methods, and fondants.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>International Cuisines</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Authentic Italian pasta making, Pan-Asian stir fries &amp; sushi, Mexican tacos, and Mediterranean dishes.
                </Text>
              </View>

              <View style={styles.subItem}>
                <View style={styles.subItemTitleRow}>
                  <CheckCircle2 size={16} color="#EA580C" />
                  <WebH3 style={styles.categoryH3}>Desserts &amp; Food Decoration</WebH3>
                </View>
                <Text style={styles.subItemText}>
                  Chocolate tempering, restaurant-quality dessert plating, sugar craft, and food styling for photography.
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 7: FAQs */}
          <View style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View style={[styles.categoryIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <HelpCircle size={26} color="#4F46E5" />
              </View>
              <View style={styles.categoryTitleGroup}>
                <WebH2 style={styles.categoryH2}>Frequently Asked Questions (FAQs)</WebH2>
                <Text style={styles.categoryDesc}>
                  Common questions on how to start learning, booking classes, and swapping skills on Leteski.
                </Text>
              </View>
            </View>

            <View style={styles.faqList}>
              {LEARN_FAQS.map((faq, idx) => {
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
        <View style={[styles.ctaBanner, { backgroundColor: '#059669' }]}>
          <WebH2 style={styles.ctaBannerTitle}>Ready to start learning something new?</WebH2>
          <Text style={styles.ctaBannerSubtitle}>
            Join thousands of curious learners on Leteski today. Find your ideal tutor or skill exchange partner in minutes.
          </Text>
          <TouchableOpacity
            style={styles.ctaBannerBtn}
            onPress={handleStartLearning}
            activeOpacity={0.9}
          >
            <Text style={[styles.ctaBannerBtnText, { color: '#059669' }]}>Browse Learning Topics</Text>
            <ArrowRight size={18} color="#059669" />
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
                <Text style={styles.footerLinkText}>Learn (Current)</Text>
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
    backgroundColor: '#ECFDF5',
  },
  navLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  navLinkTextActive: {
    color: '#059669',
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
    backgroundColor: '#059669',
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
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  mobileNavText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  mobileNavTextActive: {
    color: '#059669',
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
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 20,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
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
    backgroundColor: '#059669',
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
    borderLeftColor: '#059669',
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
    color: '#ECFDF5',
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
