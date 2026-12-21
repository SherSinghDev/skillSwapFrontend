import React, { useState, useMemo, useRef, useEffect, useCallback, Suspense, lazy } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  useWindowDimensions,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { PlayStoreButton } from '@/components/web/PlayStoreButton';
import {
  Search,
  Sparkles,
  Code,
  Palette,
  BookOpen,
  Users,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Play,
  Star,
  Heart,
  Share2,
  MessageCircle,
  TrendingUp,
  Globe,
  Shield,
  Zap,
  Award,
  Compass,
  LogIn,
  UserPlus,
  Menu,
  X,
  ChevronRight,
  Layers,
  Video,
  ThumbsUp,
  Instagram,
  Facebook,
  Youtube,
  Linkedin,
  Laptop,
  Briefcase,
  Smile,
  Check,
  Clock,
  ChevronDown,
  ChevronUp,
  HelpCircle,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { useAuth } from '@/providers/auth';
import { getSkillsWithUsers } from '@/mocks/data';
import { resolveImageUrl, DEFAULT_MOCK_AVATAR } from '@/lib/resolveImageUrl';
import { BLOG_POSTS, BlogPost, getPersistedBlogs } from '@/constants/blogs';
import { HOMEPAGE_FAQS, HOMEPAGE_FAQ_SCHEMA } from '@/constants/faqs';
import type { BlogAuthorInfo } from '@/components/web/BlogAuthorModal';

const LazyBlogAuthorModal = lazy(() =>
  import('@/components/web/BlogAuthorModal').then((m) => ({ default: m.BlogAuthorModal }))
);

const APP_LOGO = Platform.OS === 'web'
  ? { uri: '/logo-web.webp' }
  : require('@/assets/images/logo-web.webp');

const SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/profile.php?id=61596870262574',
  instagram: 'https://www.instagram.com/leteski_/',
  linkedin: 'https://www.linkedin.com/company/144158051/',
  youtube: 'https://www.youtube.com/@Leteski',
};

const AVATAR_BG_COLORS = [
  '#4F46E5', // Indigo
  '#059669', // Emerald
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#DB2777', // Pink
  '#2563EB', // Blue
  '#DC2626', // Red
  '#0891B2', // Cyan
  '#0D9488', // Teal
];

function getInitials(name?: string): string {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

function getAvatarColor(name?: string): string {
  if (!name) return AVATAR_BG_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_BG_COLORS.length;
  return AVATAR_BG_COLORS[index];
}

function optimizeWebImageUrl(uri: string, targetWidth: number): string {
  if (!uri || typeof uri !== 'string') return uri;
  if (uri.includes('images.unsplash.com')) {
    try {
      const u = new URL(uri);
      u.searchParams.set('w', String(targetWidth));
      u.searchParams.set('q', targetWidth <= 150 ? '70' : '75');
      u.searchParams.set('auto', 'format');
      u.searchParams.set('fm', 'webp');
      return u.toString();
    } catch {
      return uri;
    }
  }
  return uri;
}

function CardAvatar({ uri, name, style }: { uri?: string; name?: string; style: any }) {
  const [imageError, setImageError] = useState(false);
  const isValidUrl = Boolean(
    uri &&
    typeof uri === 'string' &&
    uri.trim().length > 0 &&
    (uri.startsWith('http://') || uri.startsWith('https://') || uri.startsWith('data:'))
  );

  const initials = getInitials(name);
  const bgColor = getAvatarColor(name);

  // If real image is not provided or fails to load, render local compressed default avatar
  if (!isValidUrl || imageError) {
    return (
      <Image
        source={{ uri: DEFAULT_MOCK_AVATAR }}
        style={[{ backgroundColor: '#E2E8F0' }, style]}
        resizeMode="cover"
        {...(Platform.OS === 'web' ? { loading: 'lazy', decoding: 'async', fetchPriority: 'low' } : {})}
      />
    );
  }

  return (
    <Image
      source={{ uri: optimizeWebImageUrl(uri || '', 120) }}
      style={[{ backgroundColor: '#E2E8F0' }, style]}
      resizeMode="cover"
      onError={() => setImageError(true)}
      {...(Platform.OS === 'web' ? { loading: 'lazy', decoding: 'async', fetchPriority: 'low' } : {})}
    />
  );
}

// Semantic HTML Heading helpers for SEO (uses React Native Text with heading ARIA roles to keep 100% layout fidelity)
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

// -------------------------------------------------------------
// DATA DEFINITIONS (Based on Sheet Specifications)
// -------------------------------------------------------------

interface SkillPost {
  id: string;
  authorName: string;
  authorRole: string;
  avatar: string;
  offering: string;
  offeringCategory: string;
  wants: string;
  wantsCategory: string;
  level: string;
  rating: number;
  reviewsCount: number;
  timeAgo: string;
  tag: string;
}

const LATEST_POSTS: SkillPost[] = [
  {
    id: 'post-1',
    authorName: 'Alex Morgan',
    authorRole: 'Senior Frontend Engineer',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Modern React 19 & Next.js Fullstack Architecture',
    offeringCategory: 'Tech',
    wants: 'Conversational Spanish & Accent Practice',
    wantsCategory: 'Languages',
    level: 'Advanced',
    rating: 4.95,
    reviewsCount: 38,
    timeAgo: '15m ago',
    tag: 'Trending',
  },
  {
    id: 'post-2',
    authorName: 'Sara Chen',
    authorRole: 'Product Designer at FinTech',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Figma Design Systems & Mobile UI/UX Prototyping',
    offeringCategory: 'Design',
    wants: 'Python Automation & Web Scraping',
    wantsCategory: 'Tech',
    level: 'Intermediate',
    rating: 5.0,
    reviewsCount: 42,
    timeAgo: '1h ago',
    tag: 'Popular',
  },
  {
    id: 'post-3',
    authorName: 'David Ross',
    authorRole: 'Voice Coach & ESL Specialist',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Spoken English Fluency, Accent & Public Speaking',
    offeringCategory: 'Languages',
    wants: 'SEO & Organic Growth Hacking',
    wantsCategory: 'Business',
    level: 'All Levels',
    rating: 4.9,
    reviewsCount: 51,
    timeAgo: '3h ago',
    tag: 'Verified',
  },
  {
    id: 'post-4',
    authorName: 'Priya Sharma',
    authorRole: 'Creative Director',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Cinematic Video Editing & DaVinci Resolve Color Grading',
    offeringCategory: 'Design',
    wants: 'TypeScript & React Native Basics',
    wantsCategory: 'Tech',
    level: 'Intermediate',
    rating: 4.98,
    reviewsCount: 29,
    timeAgo: '5h ago',
    tag: 'Featured',
  },
  {
    id: 'post-5',
    authorName: 'Rahul Verma',
    authorRole: 'Fullstack JavaScript Developer',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Node.js, Express & MongoDB REST API Development',
    offeringCategory: 'Tech',
    wants: 'French Pronunciation & Everyday Dialogue',
    wantsCategory: 'Languages',
    level: 'Intermediate',
    rating: 4.92,
    reviewsCount: 22,
    timeAgo: '6h ago',
    tag: 'Trending',
  },
  {
    id: 'post-6',
    authorName: 'Emma Watson',
    authorRole: 'Brand & Identity Specialist',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Logo Design, Typography & Brand Guidelines',
    offeringCategory: 'Design',
    wants: 'Python Data Analysis with Pandas',
    wantsCategory: 'Tech',
    level: 'Advanced',
    rating: 4.97,
    reviewsCount: 35,
    timeAgo: '7h ago',
    tag: 'Featured',
  },
  {
    id: 'post-7',
    authorName: 'Carlos Ramirez',
    authorRole: 'Native Spanish Instructor',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'Conversational Spanish for Business & Travel',
    offeringCategory: 'Languages',
    wants: 'Flutter & Cross-Platform Mobile Apps',
    wantsCategory: 'Tech',
    level: 'All Levels',
    rating: 4.88,
    reviewsCount: 40,
    timeAgo: '8h ago',
    tag: 'Verified',
  },
  {
    id: 'post-8',
    authorName: 'Sneha Patel',
    authorRole: 'UX Researcher & Interaction Designer',
    avatar: DEFAULT_MOCK_AVATAR,
    offering: 'User Interviews, Usability Testing & Wireframes',
    offeringCategory: 'Design',
    wants: 'Public Speaking & Presentation Skills',
    wantsCategory: 'Business',
    level: 'Intermediate',
    rating: 4.96,
    reviewsCount: 26,
    timeAgo: '9h ago',
    tag: 'Popular',
  },
];

// 3 Main Categories + 2 Sub-Categories each
const MAIN_CATEGORIES = [
  {
    id: 'tech',
    title: 'Technology & Development',
    tagline: 'Code, build apps, and master modern software engineering.',
    icon: Code,
    color: '#6366F1',
    bgGradient: ['#EEF2FF', '#E0E7FF'],
    subCategories: [
      {
        id: 'web-mobile',
        title: 'Web & Mobile Engineering',
        skills: ['React & Next.js', 'React Native & Expo', 'Node.js & Express', 'TypeScript'],
        count: '1,420+ Teachers',
        image: { uri: '/images/home/Web & Mobile Engineering on Leteski.avif' },
        alt: 'Leteski Teach Learn Swap',
      },
      {
        id: 'ai-data',
        title: 'AI, Data Science & Python',
        skills: ['Python Basics & OOP', 'LLMs & Prompt Eng.', 'Data Analysis & SQL', 'Machine Learning'],
        count: '980+ Teachers',
        image: { uri: '/images/home/AI, Data Science & Python on Leteski.avif' },
        alt: 'Learn Skills on Leteski',
      },
    ],
  },
  {
    id: 'design',
    title: 'Creative Arts & Design',
    tagline: 'Craft delightful digital experiences, visuals, and multimedia.',
    icon: Palette,
    color: '#EC4899',
    bgGradient: ['#FDF2F8', '#FCE7F3'],
    subCategories: [
      {
        id: 'ui-ux',
        title: 'UI/UX & Product Design',
        skills: ['Figma Masterclass', 'Wireframing & Research', 'Design Systems', 'Design Thinking'],
        count: '1,150+ Teachers',
        image: { uri: '/images/home/Learn or teach, UI, UX and Product Design.avif' },
        alt: 'Leteski Teach Online',
      },
      {
        id: 'video-photo',
        title: 'Photography & Video Editing',
        skills: ['Premiere Pro & DaVinci', 'Motion Graphics', 'Color Grading', 'Sound Design'],
        count: '820+ Teachers',
        image: { uri: '/images/home/Learn Teach Photography & Video Editing on Leteski.avif' },
        alt: 'Learn on Leteski',
      },
    ],
  },
  {
    id: 'growth',
    title: 'Languages & Personal Growth',
    tagline: 'Expand horizons with native language coaches and leadership mentors.',
    icon: Globe,
    color: '#10B981',
    bgGradient: ['#ECFDF5', '#D1FAE5'],
    subCategories: [
      {
        id: 'languages',
        title: 'Spoken English & Foreign Languages',
        skills: ['English Accent Reduction', 'Conversational Spanish', 'French for Travelers', 'German & Japanese'],
        count: '1,650+ Teachers',
        image: { uri: '/images/home/teach and learn, Spoken English & Foreign Languages on Leteski.avif' },
        alt: 'Teach on Leteski',
      },
      {
        id: 'business',
        title: 'Business, Leadership & Speaking',
        skills: ['Pitching & Public Speaking', 'Startup Strategy', 'Growth Marketing', 'Negotiation Skills'],
        count: '760+ Teachers',
        image: { uri: '/images/home/Business, Leadership, Speaking on  Leteski.avif' },
        alt: 'Leteski',
      },
    ],
  },
];

// -------------------------------------------------------------
// COMPONENT
// -------------------------------------------------------------

export default function WebHomePage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [realPosts, setRealPosts] = useState<SkillPost[]>(LATEST_POSTS);
  const [homeBlogs, setHomeBlogs] = useState<BlogPost[]>(BLOG_POSTS);
  const [selectedBlogAuthor, setSelectedBlogAuthor] = useState<BlogAuthorInfo | null>(null);
  const [isLoadingPosts, setIsLoadingPosts] = useState<boolean>(true);
  const [categoriesY, setCategoriesY] = useState<number>(0);
  const [isHydrated, setIsHydrated] = useState<boolean>(Platform.OS !== 'web');
  const [expandedFaqs, setExpandedFaqs] = useState<Record<string, boolean>>({ 'faq-1': true });

  const toggleFaq = useCallback((id: string) => {
    setExpandedFaqs((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);

  // Defer mounting below-the-fold cards on web to eliminate Total Blocking Time (TBT)
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        const handle = (window as any).requestIdleCallback(() => setIsHydrated(true), { timeout: 80 });
        return () => (window as any).cancelIdleCallback(handle);
      } else {
        const timer = setTimeout(() => setIsHydrated(true), 30);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  // Sync blogs from local/admin storage (cached in sessionStorage + deferred to idle/scroll)
  useEffect(() => {
    let isMounted = true;
    const CACHE_KEY = 'leteski_home_blogs_v1';
    const CACHE_TTL = 5 * 60 * 1000;

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const cached = JSON.parse(window.sessionStorage.getItem(CACHE_KEY) || 'null');
        if (cached?.ts && Date.now() - cached.ts < CACHE_TTL && Array.isArray(cached.data) && cached.data.length > 0) {
          setHomeBlogs(cached.data);
          return;
        }
      } catch {}
    }

    const fetchBlogs = async () => {
      try {
        const stored = await getPersistedBlogs();
        if (isMounted && stored && stored.length > 0) {
          const topBlogs = stored.slice(0, 6);
          setHomeBlogs(topBlogs);
          if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
            try {
              window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: topBlogs }));
            } catch {}
          }
        }
      } catch (e) { }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      let triggered = false;
      const runOnce = () => {
        if (triggered) return;
        triggered = true;
        window.removeEventListener('scroll', runOnce);
        fetchBlogs();
      };
      window.addEventListener('scroll', runOnce, { passive: true });
      const idleId = 'requestIdleCallback' in window
        ? (window as any).requestIdleCallback(runOnce, { timeout: 2500 })
        : setTimeout(runOnce, 1800);
      window.addEventListener('leteski:blogs-updated', fetchBlogs);
      return () => {
        isMounted = false;
        window.removeEventListener('scroll', runOnce);
        window.removeEventListener('leteski:blogs-updated', fetchBlogs);
        if ('cancelIdleCallback' in window) (window as any).cancelIdleCallback(idleId);
        else clearTimeout(idleId);
      };
    } else {
      fetchBlogs();
    }
    return () => {
      isMounted = false;
    };
  }, []);

  // Ensure complete SEO meta tags are always present in DOM (deferred to avoid blocking initial paint)
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const applyMeta = () => {
        document.title = 'Leteski — Peer-to-Peer Skill Exchange & Learning Marketplace';

        const setMeta = (name: string, content: string, isProperty = false) => {
          const attr = isProperty ? 'property' : 'name';
          let el = document.querySelector(`meta[${attr}="${name}"]`);
          if (!el) {
            el = document.createElement('meta');
            el.setAttribute(attr, name);
            document.head.appendChild(el);
          }
          el.setAttribute('content', content);
        };

        // 130 characters: within ideal 120-160 char range for SEO green check
        setMeta('description', 'Leteski is a peer-to-peer skill exchange platform where people teach what they know, join live classes, and learn what they love.');
        setMeta('keywords', 'skill exchange, peer to peer learning, skill swap, teach skills, learn skills, live classes, online tutoring, credit economy, Leteski');
        setMeta('robots', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
        setMeta('author', 'Leteski');
        setMeta('publisher', 'Gizmoverse Private Limited');

        // Canonical link: strictly declared canonical URL for homepage
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
          canonical = document.createElement('link');
          canonical.setAttribute('rel', 'canonical');
          document.head.appendChild(canonical);
        }
        canonical.setAttribute('href', 'https://leteski.com/');
      };

      let timer: any = null;
      let idleHandle: any = null;

      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        idleHandle = (window as any).requestIdleCallback(applyMeta, { timeout: 300 });
      } else {
        timer = setTimeout(applyMeta, 100);
      }

      return () => {
        if (typeof window !== 'undefined' && 'cancelIdleCallback' in window && idleHandle) {
          (window as any).cancelIdleCallback(idleHandle);
        }
        if (timer) clearTimeout(timer);
      };
    }
  }, []);

  // Fetch real skills from backend API (session-cached + triggered on scroll/idle)
  useEffect(() => {
    let isMounted = true;
    const CACHE_KEY = 'leteski_home_skills_v2';
    const CACHE_TTL = 5 * 60 * 1000;

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const cached = JSON.parse(window.sessionStorage.getItem(CACHE_KEY) || 'null');
        if (cached?.ts && Date.now() - cached.ts < CACHE_TTL && Array.isArray(cached.data) && cached.data.length > 0) {
          setRealPosts(cached.data);
          setIsLoadingPosts(false);
          return;
        }
      } catch {}
    }

    const fetchSkills = async () => {
      try {
        const skills = await getSkillsWithUsers();
        if (skills && Array.isArray(skills) && skills.length > 0 && isMounted) {
          const mapped: SkillPost[] = skills.slice(0, 12).map((s, idx) => {
            const author = s.user || ({} as any);
            const authorName = author.name || 'Community Member';
            const authorRole =
              author.teacherProfile?.qualifications?.[0] ||
              author.bio?.slice(0, 45) ||
              s.category ||
              'Skill Tutor';
            const rawAvatar = author.avatarUrl || (author as any).avatar || '';
            const avatar = resolveImageUrl(rawAvatar, DEFAULT_MOCK_AVATAR) || DEFAULT_MOCK_AVATAR;
            const offering = s.title || 'Skill Coaching';
            const offeringCategory = s.category || 'Tech';
            const wants =
              Array.isArray(author.skillsWanted) && author.skillsWanted.length > 0
                ? author.skillsWanted.join(', ')
                : 'Open to skill exchanges';
            const wantsCategory = s.subCategory || s.subcategory || 'Exchange';
            const level = s.level || 'All Levels';
            const reviewsCount = Number(
              (author as any).reviewCount ??
              (author as any).reviewsCount ??
              (author as any).totalReviews ??
              (s as any).reviewCount ??
              (s as any).reviewsCount ??
              0
            );
            const rating = reviewsCount > 0
              ? Number((author as any).rating ?? (s as any).rating ?? 0)
              : 0;
            const tag = s.promoted
              ? 'Featured'
              : author.isVerified
                ? 'Verified'
                : idx % 2 === 0
                  ? 'Trending'
                  : 'Popular';

            return {
              id: String(s.id || s._id || `skill-${idx}`),
              authorName,
              authorRole,
              avatar,
              offering,
              offeringCategory,
              wants,
              wantsCategory,
              level,
              rating,
              reviewsCount,
              timeAgo: 'Live Now',
              tag,
            };
          });
          setRealPosts(mapped);
          if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
            try {
              window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: mapped }));
            } catch {}
          }
        }
      } catch (err) {
        console.warn('[WebHomePage] Failed fetching live skills from backend:', err);
      } finally {
        if (isMounted) setIsLoadingPosts(false);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      let triggered = false;
      const runOnce = () => {
        if (triggered) return;
        triggered = true;
        window.removeEventListener('scroll', runOnce);
        fetchSkills();
      };
      window.addEventListener('scroll', runOnce, { passive: true });
      const idleId = 'requestIdleCallback' in window
        ? (window as any).requestIdleCallback(runOnce, { timeout: 3500 })
        : setTimeout(runOnce, 2500);
      return () => {
        isMounted = false;
        window.removeEventListener('scroll', runOnce);
        if ('cancelIdleCallback' in window) (window as any).cancelIdleCallback(idleId);
        else clearTimeout(idleId);
      };
    } else {
      const timerId = setTimeout(fetchSkills, 2500);
      return () => {
        isMounted = false;
        clearTimeout(timerId);
      };
    }
  }, []);

  const scrollRef = useRef<ScrollView>(null);
  const categoriesRef = useRef<View>(null);

  const handleLoginPress = () => {
    router.push('/login');
  };

  const handleSignUpPress = () => {
    router.push('/login');
  };

  const handleDashboardPress = () => {
    router.push('/(tabs)/home' as any);
  };

  const handleExploreSkillsPress = () => {
    if (isAuthenticated) {
      router.push('/(tabs)/home' as any);
    } else {
      router.push('/login');
    }
  };

  const handleExploreMorePress = () => {
    if (isAuthenticated) {
      router.push('/(tabs)/home' as any);
    } else {
      router.push('/login');
    }
  };

  const handleSwapCardPress = (skillId: string) => {
    if (isAuthenticated) {
      router.push(`/skill/${skillId}` as any);
    } else {
      router.push('/login');
    }
  };

  const scrollToCategories = () => {
    setTimeout(() => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const elem = document.getElementById('core-categories');
        if (elem) {
          elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      if (scrollRef.current && categoriesY > 0) {
        scrollRef.current.scrollTo({ y: Math.max(0, categoriesY - 70), animated: true });
      }
    }, 50);
  };

  // Filter latest posts based on search and category
  const filteredPosts = useMemo(() => {
    return realPosts.filter((post) => {
      if (selectedCategoryFilter !== 'All') {
        const cat = selectedCategoryFilter.toLowerCase();
        const offCat = post.offeringCategory.toLowerCase();
        const wantCat = post.wantsCategory.toLowerCase();
        if (!offCat.includes(cat) && !wantCat.includes(cat)) {
          return false;
        }
      }

      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;

      return (
        post.offering.toLowerCase().includes(q) ||
        post.wants.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.authorRole.toLowerCase().includes(q) ||
        post.offeringCategory.toLowerCase().includes(q)
      );
    });
  }, [realPosts, searchQuery, selectedCategoryFilter]);

  return (
    <View style={styles.pageContainer}>
      {/* ------------------------------------------------------------- */}
      {/* TOP ANNOUNCEMENT BANNER */}
      {/* ------------------------------------------------------------- */}
      <View style={[styles.announcementBar, isMobile && styles.announcementBarMobile]}>
        <View style={[styles.announcementContent, isMobile && styles.announcementContentMobile]}>
          <Sparkles size={isMobile ? 12 : 14} color="#FDE047" />
          <Text style={[styles.announcementText, isMobile && styles.announcementTextMobile]}>
            {isMobile ? (
              'Trade skills & learn'
            ) : (
              <>Welcome to <Text style={styles.boldText}>Leteski</Text> — Trade your skills, grow together</>
            )}
          </Text>
        </View>
      </View>

      {/* ------------------------------------------------------------- */}
      {/* HEADER / NAVIGATION (Sheet Item 2: Header) */}
      {/* ------------------------------------------------------------- */}
      <header style={headerHtmlStyle}>
        <View style={[styles.headerInner, isMobile && styles.headerInnerMobile]}>
          {/* Logo with homepage link */}
          <Link href="/" asChild>
            <TouchableOpacity
              style={StyleSheet.flatten([styles.logoContainer, isMobile && styles.logoContainerMobile])}
              onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
              activeOpacity={0.8}
              accessibilityRole="link"
            >
            <View style={[styles.logoImageWrapper, isMobile && styles.logoImageWrapperMobile]}>
              <Image
                source={APP_LOGO}
                style={[styles.logoImage, isMobile && styles.logoImageMobile]}
                resizeMode="contain"
                {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto', fetchPriority: 'high' } : {})}
              />
            </View>
            <View style={styles.logoTextWrapper}>
              <Text style={[styles.logoText, isMobile && styles.logoTextMobile]}>
                Leteski
              </Text>
              {!isMobile && (
                <Text style={styles.logoTagline} className="logo-tagline">SKILL EXCHANGE PLATFORM</Text>
              )}
            </View>
            </TouchableOpacity>
          </Link>

          {/* Platform Pages Navigation Links (Home, Teach, Learn, Swap, About Us, Privacy Policy, Contact Us) */}
          {!isMobile && (
            <View style={styles.navLinks}>
              <Link href="/" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>Home</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/teach" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>Teach</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/learn" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>Learn</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/swap" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>Swap</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/about" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>About Us</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/privacy" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>Privacy Policy</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/contact" asChild>
                <TouchableOpacity style={styles.navLinkItem} accessibilityRole="link">
                  <Text style={styles.navLinkText}>Contact Us</Text>
                </TouchableOpacity>
              </Link>
            </View>
          )}

          {/* Login / Auth Action Buttons (Requested by user) */}
          <View style={[styles.headerAuth, isMobile && styles.headerAuthMobile]}>
            <PlayStoreButton variant="header" compact={isMobile} />
            {isAuthenticated ? (
              <Link href="/(tabs)/home" asChild>
                <TouchableOpacity
                  style={StyleSheet.flatten([styles.dashboardBtn, isMobile && styles.dashboardBtnMobile])}
                  activeOpacity={0.85}
                  accessibilityRole="link"
                >
                  <Compass size={isMobile ? 14 : 16} color="#FFFFFF" />
                  <Text style={[styles.dashboardBtnText, isMobile && styles.dashboardBtnTextMobile]}>
                    {isMobile ? 'Open' : 'Open Platform'}
                  </Text>
                </TouchableOpacity>
              </Link>
            ) : (
              <View style={styles.authBtnGroup}>
                <Link href="/login" asChild>
                  <TouchableOpacity
                    style={StyleSheet.flatten([styles.loginBtn, isMobile && styles.loginBtnMobile])}
                    activeOpacity={0.85}
                    accessibilityRole="link"
                  >
                    <LogIn size={isMobile ? 13 : 15} color="#4F46E5" />
                    <Text style={[styles.loginBtnText, isMobile && styles.loginBtnTextMobile]}>Log In</Text>
                  </TouchableOpacity>
                </Link>
                {!isMobile && (
                  <Link href={"/login?flow=signup" as any} asChild>
                    <TouchableOpacity style={styles.signupBtn} activeOpacity={0.85} accessibilityRole="link">
                      <Text style={styles.signupBtnText}>Get Started</Text>
                      <ArrowRight size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </Link>
                )}
              </View>
            )}

            {/* Mobile Hamburger Menu Toggle */}
            {isMobile && (
              <TouchableOpacity
                style={styles.menuToggle}
                onPress={() => setMobileMenuOpen(!mobileMenuOpen)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                {mobileMenuOpen ? <X size={22} color="#0F172A" /> : <Menu size={22} color="#0F172A" />}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Mobile Dropdown Menu */}
        {isMobile && mobileMenuOpen && (
          <View style={styles.mobileNavDropdown}>
            <Text style={styles.mobileNavHeader}>Categories</Text>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Home</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/teach' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Teach (Earn & Share)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/learn' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Learn (Explore Skills)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/swap' as any);
              }}
            >
              <Text style={styles.mobileNavText}>Swap (Skill Exchange)</Text>
            </TouchableOpacity>

            <Text style={[styles.mobileNavHeader, { marginTop: 12 }]}>Platform Pages</Text>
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
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/blogs');
              }}
            >
              <Text style={styles.mobileNavText}>Blogs & Guides</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/terms');
              }}
            >
              <Text style={styles.mobileNavText}>Terms of Service</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mobileNavItem}
              onPress={() => {
                setMobileMenuOpen(false);
                router.push('/help');
              }}
            >
              <Text style={styles.mobileNavText}>Help & Support</Text>
            </TouchableOpacity>
            <View style={styles.mobileAuthRow}>
              {isAuthenticated ? (
                <TouchableOpacity
                  style={[styles.mobileLoginBtn, { backgroundColor: '#10B981', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
                  onPress={() => {
                    setMobileMenuOpen(false);
                    handleDashboardPress();
                  }}
                >
                  <Compass size={18} color="#FFFFFF" />
                  <Text style={[styles.mobileLoginBtnText, { color: '#FFFFFF', fontWeight: '700' }]}>Open Platform</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.mobileLoginBtn}
                  onPress={() => {
                    setMobileMenuOpen(false);
                    handleLoginPress();
                  }}
                >
                  <Text style={styles.mobileLoginBtnText}>Log In to Account</Text>
                </TouchableOpacity>
              )}
              <PlayStoreButton variant="mobileMenu" onPressAfter={() => setMobileMenuOpen(false)} />
            </View>
          </View>
        )}
      </header>

      {/* ------------------------------------------------------------- */}
      {/* MAIN SCROLLABLE CONTENT */}
      {/* ------------------------------------------------------------- */}
      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO SECTION */}
        <View style={[styles.heroSection, isMobile && styles.heroSectionMobile]}>
          <View style={styles.heroBadge}>
            <Sparkles size={14} color="#6366F1" />
            <Text style={styles.heroBadgeText}>Trade Skills, Not Money • Leteski</Text>
          </View>

          <WebH1 style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>
            Leteski: Teach What You Know |{'\n'}
            <Text style={styles.heroTitleGradient}>Learn What You Love.</Text>
          </WebH1>

          <Text style={[styles.heroSubtitle, isMobile && styles.heroSubtitleMobile]}>
            Leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other, joining live group classes, and earning real money while they teach. Powered by a simple credit economy.
          </Text>

          {/* Quick Hero Actions */}
          <View style={styles.heroActionGroup}>
            <Link href={(isAuthenticated ? '/(tabs)/home' : '/login') as any} asChild>
              <TouchableOpacity style={StyleSheet.flatten([styles.heroPrimaryBtn, isMobile && styles.heroBtnMobile])} activeOpacity={0.85} accessibilityRole="link">
              <Text style={styles.heroPrimaryBtnText}>Start Swapping Now</Text>
              <ArrowRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </Link>
            <TouchableOpacity style={[styles.heroSecondaryBtn, isMobile && styles.heroBtnMobile]} onPress={scrollToCategories} activeOpacity={0.85}>
              <Compass size={18} color="#4F46E5" />
              <Text style={styles.heroSecondaryBtnText}>Explore Categories</Text>
            </TouchableOpacity>
          </View>

          {/* Statistics Bar */}
          <View style={[styles.statsBar, isMobile && styles.statsBarMobile]}>
            <View style={[styles.statItem, isMobile && styles.statItemMobile]}>
              <Text style={styles.statNumber}>5,000+</Text>
              <Text style={styles.statLabel}>Skills Shared</Text>
            </View>
            {!isMobile && <View style={styles.statDivider} />}
            <View style={[styles.statItem, isMobile && styles.statItemMobile]}>
              <Text style={styles.statNumber}>15,000+</Text>
              <Text style={styles.statLabel}>Active Learners</Text>
            </View>
            {!isMobile && <View style={styles.statDivider} />}
            <View style={[styles.statItem, isMobile && styles.statItemMobile]}>
              <Text style={styles.statNumber}>98.4%</Text>
              <Text style={styles.statLabel}>Match Satisfaction</Text>
            </View>
            {!isMobile && <View style={styles.statDivider} />}
            <View style={[styles.statItem, isMobile && styles.statItemMobile]}>
              <Text style={styles.statNumber}>100%</Text>
              <Text style={styles.statLabel}>Peer-Powered</Text>
            </View>
          </View>
        </View>

        {isHydrated && (
          <>
            {/* ------------------------------------------------------------- */}
            {/* WHAT YOU CAN DO ON LETESKI (Full Description & Features) */}
            {/* ------------------------------------------------------------- */}
            <View style={styles.featuresSectionContainer}>
              <View style={styles.sectionHeaderCenter}>
                <View style={styles.sectionBadgeIndigo}>
                  <Sparkles size={14} color="#6366F1" />
                  <Text style={styles.sectionBadgeIndigoText}>Peer-to-Peer Learning Marketplace</Text>
                </View>
                <WebH2 style={[styles.sectionTitle, isMobile && styles.sectionTitleMobile]}>What You Can Do on Leteski</WebH2>
                <Text style={styles.sectionSubtitleCenter}>
                  Leteski is a peer-to-peer learning marketplace where everyone is both a teacher and a learner. Instead of paying heavy course fees, you trade: offer a skill you're good at — photography, coding, Spanish, yoga — and learn a skill you want, from a real person, in a live session.{'\n\n'}Create your Leteski account, become a teacher or learner, share your expertise, explore new opportunities, and grow through learning and teaching with Leteski.
                </Text>
              </View>

              <View style={styles.featuresGrid}>
                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#EEF2FF' }]}>
                    <Users size={22} color="#6366F1" />
                  </View>
                  <Text style={styles.featureTitle}>1-on-1 Skill Swaps</Text>
                  <Text style={styles.featureDesc}>
                    Get matched with compatible partners by shared interests, categories, and what you each want to learn. Chat, agree on a time, and jump into an in-app call.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#FDF2F8' }]}>
                    <Video size={22} color="#EC4899" />
                  </View>
                  <Text style={styles.featureTitle}>Group Classes</Text>
                  <Text style={styles.featureDesc}>
                    Teach or join live classes with multiple students: single sessions, or recurring daily/weekly courses. Class recordings, assignments, and quizzes keep learners engaged.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#FFFBEB' }]}>
                    <MessageCircle size={22} color="#F59E0B" />
                  </View>
                  <Text style={styles.featureTitle}>Community Wall</Text>
                  <Text style={styles.featureDesc}>
                    Post wins, ask questions, comment, and discover inspiring teachers through the live interactive social feed.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#ECFDF5' }]}>
                    <BookOpen size={22} color="#10B981" />
                  </View>
                  <Text style={styles.featureTitle}>Resource Library</Text>
                  <Text style={styles.featureDesc}>
                    Share and discover articles, videos, and documents curated by the community, with endorsements and trending tags.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#F5F3FF' }]}>
                    <Zap size={22} color="#8B5CF6" />
                  </View>
                  <Text style={styles.featureTitle}>Credit Economy (1 Credit = ₹1)</Text>
                  <Text style={styles.featureDesc}>
                    One simple currency: 1 Credit = ₹1. Earn credits by teaching and by completing swaps; spend them to unlock classes and premium sessions.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#ECFDF5' }]}>
                    <TrendingUp size={22} color="#059669" />
                  </View>
                  <Text style={styles.featureTitle}>Real Earnings</Text>
                  <Text style={styles.featureDesc}>
                    Earn real money as you teach classes and mentor learners, with a transparent earnings dashboard, clear tracking, and fast payout requests.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#EFF6FF' }]}>
                    <Shield size={22} color="#2563EB" />
                  </View>
                  <Text style={styles.featureTitle}>Trust & Safety</Text>
                  <Text style={styles.featureDesc}>
                    Profile verification, reviews and ratings, five-star rewards, report/block tools, and a full admin moderation console.
                  </Text>
                </View>

                <View style={styles.featureCard}>
                  <View style={[styles.featureIconBadge, { backgroundColor: '#FEF3C7' }]}>
                    <Sparkles size={22} color="#D97706" />
                  </View>
                  <Text style={styles.featureTitle}>Built for Momentum</Text>
                  <Text style={styles.featureDesc}>
                    Notifications, streaks of matched recommendations, certificates, practice tests, and an AI assistant that helps you find your next swap.
                  </Text>
                </View>
              </View>
            </View>

            {/* ------------------------------------------------------------- */}
            {/* LATEST POST SECTION (Sheet Item 3: Latest Post Section) */}
            {/* ------------------------------------------------------------- */}
            <View style={styles.sectionContainer}>
              <View style={[styles.sectionHeader, isMobile && styles.sectionHeaderMobile]}>
                <View style={[styles.sectionHeaderLeft, isMobile && styles.sectionHeaderLeftMobile]}>
                  <View style={styles.sectionBadge}>
                    <Zap size={14} color="#EA580C" />
                    <Text style={styles.sectionBadgeText}>Live Community Feed</Text>
                  </View>
                  <WebH2 style={[styles.sectionTitle, isMobile && styles.sectionTitleMobile]}>Leteski Posts &amp; Skill Exchanges</WebH2>
                  <Text style={[styles.sectionSubtitle, isMobile && styles.sectionSubtitleMobile]}>
                    Explore Leteski Posts &amp; Skill Exchanges to find skills people want to teach, subjects they want to learn, and opportunities to connect with other members. Browse shared posts, discover interesting skills, find potential learning partners, and see how people exchange knowledge through Leteski.
                  </Text>
                </View>

                {/* Category Filter Pills */}
                <View style={styles.filterPillGroup}>
                  {['All', 'Tech', 'Design', 'Languages'].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.filterPill,
                        selectedCategoryFilter === cat && styles.filterPillActive,
                      ]}
                      onPress={() => setSelectedCategoryFilter(cat)}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          selectedCategoryFilter === cat && styles.filterPillTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Cards Grid (8 cards at a time) */}
              <View style={styles.cardsGrid}>
                {filteredPosts.slice(0, 8).map((post) => (
                  <Link key={post.id} href={(isAuthenticated ? `/skill/${post.id}` : '/login') as any} asChild>
                    <TouchableOpacity
                      style={styles.postCard}
                      activeOpacity={0.92}
                      accessibilityRole="link"
                    >
                    <View style={styles.postHeader}>
                      <CardAvatar uri={post.avatar} name={post.authorName} style={styles.postAvatar} />
                      <View style={styles.postAuthorInfo}>
                        <View style={styles.postAuthorTop}>
                          <Text style={styles.postAuthorName}>{post.authorName}</Text>
                          <View style={styles.postTagBadge}>
                            <Text style={styles.postTagBadgeText}>{post.tag}</Text>
                          </View>
                        </View>
                        <Text style={styles.postAuthorRole}>{post.authorRole}</Text>
                      </View>
                      <Text style={styles.postTime}>{post.timeAgo}</Text>
                    </View>

                    {/* Offering Box */}
                    <View style={styles.swapBoxOffering}>
                      <View style={styles.swapBoxLabelRow}>
                        <Text style={styles.swapOfferingLabel}>TEACHING / OFFERING</Text>
                        <Text style={styles.swapBadgeTech}>{post.offeringCategory}</Text>
                      </View>
                      <Text style={styles.swapOfferingTitle}>{post.offering}</Text>
                    </View>

                    {/* Swap Icon Divider */}
                    <View style={styles.swapDividerRow}>
                      <View style={styles.swapDividerLine} />
                      <View style={styles.swapDividerCircle}>
                        <Zap size={14} color="#6366F1" />
                      </View>
                      <View style={styles.swapDividerLine} />
                    </View>

                    {/* Wanting Box */}
                    <View style={styles.swapBoxWants}>
                      <View style={styles.swapBoxLabelRow}>
                        <Text style={styles.swapWantsLabel}>LOOKING TO LEARN</Text>
                        <Text style={styles.swapBadgeLang}>{post.wantsCategory}</Text>
                      </View>
                      <Text style={styles.swapWantsTitle}>{post.wants}</Text>
                    </View>

                    {/* Card Footer */}
                    <View style={styles.postCardFooter}>
                      <View style={styles.postRatingRow}>
                        <Star size={14} color="#F59E0B" fill="#F59E0B" />
                        <Text style={styles.postRatingText}>
                          {post.reviewsCount > 0 ? Number(post.rating || 0).toFixed(1) : 'New'}{' '}
                          <Text style={styles.postReviewsText}>({post.reviewsCount})</Text>
                        </Text>
                      </View>
                      <View style={styles.postSwapBtn}>
                        <Text style={styles.postSwapBtnText}>Request Swap</Text>
                        <ArrowRight size={13} color="#4F46E5" />
                      </View>
                    </View>
                    </TouchableOpacity>
                  </Link>
                ))}
              </View>

              {/* Explore More Button */}
              <View style={styles.exploreMoreWrapper}>
                <Link href={(isAuthenticated ? '/(tabs)/home' : '/login') as any} asChild>
                  <TouchableOpacity
                    style={styles.exploreMoreBtn}
                    activeOpacity={0.85}
                    accessibilityRole="link"
                  >
                    <Text style={styles.exploreMoreBtnText}>Explore More</Text>
                    <ArrowRight size={16} color="#4F46E5" />
                  </TouchableOpacity>
                </Link>
              </View>
            </View>

            {/* ------------------------------------------------------------- */}
            {/* 3 MAIN CATEGORIES & SUB-CATEGORIES (Sheet Item 3 & 4) */}
            {/* ------------------------------------------------------------- */}
            <View
              nativeID="core-categories"
              id="core-categories"
              onLayout={(e) => {
                const y = e.nativeEvent.layout.y;
                if (y > 0) setCategoriesY(y);
              }}
              style={styles.sectionContainerDark}
            >
              <View style={styles.sectionHeaderCenter}>
                <View style={styles.sectionBadgePurple}>
                  <Layers size={14} color="#818CF8" />
                  <Text style={styles.sectionBadgePurpleText}>Structured Learning Paths</Text>
                </View>
                <WebH2 style={[styles.sectionTitleWhite, isMobile && styles.sectionTitleWhiteMobile]}>Explore 3 Core Categories of Leteski</WebH2>
                <Text style={styles.sectionSubtitleMuted}>
                  Every category features dedicated sub-specialties with verified peer tutors ready to exchange knowledge.
                </Text>
              </View>

              {/* Loop over the 3 Main Categories */}
              {MAIN_CATEGORIES.map((mainCat, index) => {
                const IconComp = mainCat.icon;
                return (
                  <View key={mainCat.id} style={styles.mainCategoryBlock}>
                    <View style={styles.mainCategoryHeader}>
                      <View style={[styles.mainCategoryIconBadge, { backgroundColor: mainCat.color }]}>
                        <IconComp size={22} color="#FFFFFF" />
                      </View>
                      <View style={styles.mainCategoryTitleGroup}>
                        <Text style={styles.mainCategoryNumber}>CATEGORY {index + 1}</Text>
                        <WebH3 style={[styles.mainCategoryTitle, isMobile && styles.mainCategoryTitleMobile]}>{mainCat.title}</WebH3>
                        <Text style={styles.mainCategoryTagline}>{mainCat.tagline}</Text>
                      </View>
                    </View>

                    {/* Sub-categories grid (1 or 2 sub-categories as per sheet) */}
                    <View style={styles.subCategoryGrid}>
                      {mainCat.subCategories.map((sub) => (
                        <View key={sub.id} style={styles.subCategoryCard}>
                          <Image
                            source={typeof sub.image === 'string' ? { uri: optimizeWebImageUrl(sub.image, isMobile ? 420 : 600) } : sub.image}
                            style={styles.subCategoryImage}
                            accessibilityLabel={sub.alt}
                            {...(Platform.OS === 'web' ? { loading: 'lazy', decoding: 'async', fetchPriority: 'low', alt: sub.alt } : {})}
                          />
                          <View style={styles.subCategoryContent}>
                            <View style={styles.subCategoryTop}>
                              <Text style={styles.subCategoryTitle}>{sub.title}</Text>
                              <Text style={styles.subCategoryCount}>{sub.count}</Text>
                            </View>
                            <View style={styles.subCategorySkillsWrap}>
                              {sub.skills.map((skill) => (
                                <View key={skill} style={styles.subCategorySkillPill}>
                                  <Check size={11} color="#10B981" />
                                  <Text style={styles.subCategorySkillText}>{skill}</Text>
                                </View>
                              ))}
                            </View>
                            <Link href={(isAuthenticated ? '/(tabs)/home' : '/login') as any} asChild>
                              <TouchableOpacity
                                style={styles.subCategoryAction}
                                activeOpacity={0.8}
                                accessibilityRole="link"
                              >
                                <Text style={styles.subCategoryActionText}>Browse Tutors & Swaps</Text>
                                <ChevronRight size={15} color="#4F46E5" />
                              </TouchableOpacity>
                            </Link>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>

            {/* ------------------------------------------------------------- */}
            {/* HOW IT WORKS SECTION */}
            {/* ------------------------------------------------------------- */}
            <View style={styles.howItWorksSection}>
              <Text style={styles.howItWorksPre}>Simple. Seamless. Collaborative.</Text>
              <WebH2 style={[styles.howItWorksTitle, isMobile && styles.howItWorksTitleMobile]}>How Leteski Skill Exchange Works in 3 Steps</WebH2>
              <Text style={[styles.sectionSubtitleCenter, { marginBottom: 28 }]}>
                Leteski makes skill exchange simple, seamless, and collaborative. First, list the skills you can teach, from coding and UI design to languages and music. Next, discover skills you want to learn and find compatible members. Finally, connect through live 1-on-1 video sessions with screen sharing and real-time chat.
              </Text>
              <View style={[styles.howStepsRow, isMobile && styles.howStepsRowMobile]}>
                <View style={[styles.howStepCard, isMobile && styles.howStepCardMobile]}>
                  <View style={styles.howStepNumberBadge}>
                    <Text style={styles.howStepNumberText}>1</Text>
                  </View>
                  <Code size={28} color="#6366F1" />
                  <Text style={styles.howStepTitle}>Post What You Teach</Text>
                  <Text style={styles.howStepDesc}>
                    List skills you excel at — whether coding, conversational French, UI design, or guitar playing.
                  </Text>
                </View>

                {!isMobile && (
                  <View style={styles.howStepArrow}>
                    <ArrowRight size={22} color="#CBD5E1" />
                  </View>
                )}

                <View style={[styles.howStepCard, isMobile && styles.howStepCardMobile]}>
                  <View style={styles.howStepNumberBadge}>
                    <Text style={styles.howStepNumberText}>2</Text>
                  </View>
                  <Compass size={28} color="#EC4899" />
                  <Text style={styles.howStepTitle}>Pick What You Want</Text>
                  <Text style={styles.howStepDesc}>
                    Browse members seeking what you offer. Filter by skill, schedule, and match compatibility.
                  </Text>
                </View>

                {!isMobile && (
                  <View style={styles.howStepArrow}>
                    <ArrowRight size={22} color="#CBD5E1" />
                  </View>
                )}

                <View style={[styles.howStepCard, isMobile && styles.howStepCardMobile]}>
                  <View style={styles.howStepNumberBadge}>
                    <Text style={styles.howStepNumberText}>3</Text>
                  </View>
                  <Video size={28} color="#10B981" />
                  <Text style={styles.howStepTitle}>Connect & Video Swap</Text>
                  <Text style={styles.howStepDesc}>
                    Hop into live, built-in 1-on-1 video sessions with screen-sharing and real-time chat.
                  </Text>
                </View>
              </View>

              <Link href={(isAuthenticated ? '/(tabs)/home' : '/login') as any} asChild>
                <TouchableOpacity style={styles.ctaBannerBtn} activeOpacity={0.85} accessibilityRole="link">
                  <Text style={styles.ctaBannerBtnText}>Get Started & Post Your First Skill</Text>
                  <ArrowRight size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </Link>

              <Text style={styles.howItWorksClosingTagline}>Leteski — teach what you know. Learn what you love.</Text>
            </View>

            {/* ------------------------------------------------------------- */}
            {/* FEATURED BLOGS & GUIDES SECTION (Web only) */}
            {/* ------------------------------------------------------------- */}
            <View style={styles.homeBlogsSection}>
              <View style={styles.sectionHeaderCenter}>
                <View style={styles.sectionBadgeIndigo}>
                  <BookOpen size={14} color="#6366F1" />
                  <Text style={styles.sectionBadgeIndigoText}>Leteski Knowledge Hub</Text>
                </View>
                <WebH2 style={styles.sectionTitle}>Leteski Blog &amp; Guides</WebH2>
                <Text style={styles.sectionSubtitleCenter}>
                  Explore the Leteski Blog &amp; Guides for expert insights, practical tips, and helpful resources on learning new skills, teaching, and skill exchange. Discover trending skills, educational guides, teaching opportunities, and ways to grow your knowledge with Leteski. Learn something new, share what you know, and make every skill count.
                </Text>
              </View>

              <View style={styles.homeBlogsGrid}>
                {homeBlogs.slice(0, 3).map((post) => (
                  <View
                    key={post.id}
                    style={StyleSheet.flatten([
                      styles.homeBlogCard,
                      isDesktop ? styles.homeBlogCard3Col : isTablet ? styles.homeBlogCard2Col : styles.homeBlogCard1Col,
                    ])}
                  >
                    <Link href={`/blogs/${post.slug}` as any} asChild>
                      <TouchableOpacity activeOpacity={0.88} accessibilityRole="link">
                        <View style={styles.homeBlogCoverWrap}>
                          <Image
                            source={{ uri: optimizeWebImageUrl(post.coverImage, isMobile ? 440 : 640) }}
                            style={styles.homeBlogCover}
                            resizeMode="cover"
                            {...(Platform.OS === 'web' ? { loading: 'lazy', decoding: 'async', fetchPriority: 'low' } : {})}
                          />
                          <View style={styles.homeBlogBadgeWrap}>
                            <View style={[styles.categoryBadge, { backgroundColor: '#FFFFFF' }]}>
                              <Text style={[styles.categoryBadgeText, { color: post.categoryColor }]}>
                                {post.category}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    </Link>

                    <View style={styles.homeBlogBody}>
                      <Link href={`/blogs/${post.slug}` as any} asChild>
                        <TouchableOpacity activeOpacity={0.88} accessibilityRole="link">
                          <View style={styles.homeBlogMetaRow}>
                            <View style={styles.metaItem}>
                              <Clock size={12} color="#64748B" />
                              <Text style={styles.metaText}>{post.readTime}</Text>
                            </View>
                            <Text style={styles.metaDot}>•</Text>
                            <Text style={styles.metaDateText}>{post.publishedAt}</Text>
                          </View>

                          <Text style={styles.homeBlogTitle} numberOfLines={2}>
                            {post.title}
                          </Text>
                          <Text style={styles.homeBlogExcerpt} numberOfLines={3}>
                            {post.excerpt}
                          </Text>
                        </TouchableOpacity>
                      </Link>

                      <View style={styles.homeBlogFooter}>
                        <TouchableOpacity
                          style={styles.authorRowSmall}
                          activeOpacity={0.75}
                          onPress={() => setSelectedBlogAuthor(post.author)}
                          accessibilityRole="button"
                          accessibilityLabel={`View profile of ${post.author.name}`}
                        >
                          <Image
                            source={{ uri: optimizeWebImageUrl(post.author.avatar, 96) }}
                            style={styles.authorAvatarSmall}
                            resizeMode="cover"
                            {...(Platform.OS === 'web' ? { loading: 'lazy', decoding: 'async', fetchPriority: 'low' } : {})}
                          />
                          <Text style={styles.authorNameSmall} numberOfLines={1}>
                            {post.author.name}
                          </Text>
                        </TouchableOpacity>

                        <Link href={`/blogs/${post.slug}` as any} asChild>
                          <TouchableOpacity style={styles.cardReadLink} activeOpacity={0.85} accessibilityRole="link">
                            <Text style={styles.cardReadLinkText}>Read Guide</Text>
                            <ArrowRight size={14} color="#4F46E5" />
                          </TouchableOpacity>
                        </Link>
                      </View>
                    </View>
                  </View>
                ))}
              </View>

              {/* View All Blogs Button */}
              <View style={styles.viewAllBlogsWrapper}>
                <Link href="/blogs" asChild>
                  <TouchableOpacity
                    style={styles.viewAllBlogsBtn}
                    activeOpacity={0.88}
                    accessibilityRole="link"
                  >
                    <BookOpen size={18} color="#FFFFFF" />
                    <Text style={styles.viewAllBlogsBtnText}>View All Blogs & Guides</Text>
                    <ArrowRight size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </Link>
              </View>
            </View>

            {/* ------------------------------------------------------------- */}
            {/* FREQUENTLY ASKED QUESTIONS (FAQ Section) */}
            {/* ------------------------------------------------------------- */}
            <View style={styles.faqSectionContainer}>
              <View style={styles.faqInnerContainer}>
                <View style={styles.sectionHeaderCenter}>
                  <View style={styles.sectionBadgeIndigo}>
                    <HelpCircle size={14} color="#6366F1" />
                    <Text style={styles.sectionBadgeIndigoText}>Got Questions?</Text>
                  </View>
                  <WebH2 style={[styles.sectionTitle, isMobile && styles.sectionTitleMobile]}>
                    Frequently Asked Questions
                  </WebH2>
                  <Text style={styles.sectionSubtitleCenter}>
                    Learn how skill exchange works without spending money, and explore all possibilities on Leteski.{'\n\n'}Find answers to common questions about Leteski, how skill exchange works, creating learner and teacher accounts, sharing your skills, discovering new things to learn, and connecting with people to teach and learn. Explore our FAQs to understand how to get started with Leteski.
                  </Text>
                </View>

                <View style={styles.faqList}>
                  {HOMEPAGE_FAQS.map((faq, index) => {
                    const isExpanded = Boolean(expandedFaqs[faq.id]);
                    return (
                      <View
                        key={faq.id}
                        style={[styles.faqCard, isExpanded && styles.faqCardExpanded]}
                      >
                        <TouchableOpacity
                          style={styles.faqHeaderBtn}
                          onPress={() => toggleFaq(faq.id)}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: isExpanded }}
                        >
                          <View style={styles.faqQuestionRow}>
                            <View style={[styles.faqNumberBadge, isExpanded && styles.faqNumberBadgeActive]}>
                              <Text style={[styles.faqNumberText, isExpanded && styles.faqNumberTextActive]}>
                                {index + 1}
                              </Text>
                            </View>
                            <Text style={[styles.faqQuestionText, isExpanded && styles.faqQuestionTextExpanded]}>
                              {faq.question}
                            </Text>
                          </View>
                          <View style={[styles.faqIconCircle, isExpanded && styles.faqIconCircleActive]}>
                            {isExpanded ? (
                              <ChevronUp size={18} color="#4F46E5" />
                            ) : (
                              <ChevronDown size={18} color="#64748B" />
                            )}
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <View style={styles.faqAnswerContainer}>
                            {faq.answer.split('\n\n').map((paragraph, pIdx) => (
                              <Text key={pIdx} style={styles.faqParagraph}>
                                {paragraph}
                              </Text>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* ------------------------------------------------------------- */}
            {/* FOOTER (Sheet Item 1: Footer) */}
            {/* ------------------------------------------------------------- */}
            <footer style={footerHtmlStyle}>
              <View style={styles.footerInner}>
                <View style={styles.footerMainCol}>
                  {/* Logo */}
                  <View style={styles.footerLogoRow}>
                    <View style={styles.footerLogoImageWrapper}>
                      <Image
                        source={APP_LOGO}
                        style={styles.footerLogoImage}
                        resizeMode="contain"
                        {...(Platform.OS === 'web' ? { loading: 'lazy', decoding: 'async' } : {})}
                      />
                    </View>
                    <Text style={styles.footerLogoText}>
                      Leteski
                    </Text>
                  </View>

                  {/* What we do in 25 to 40 Words (Sheet Item 1: "What we do in 25 to 40 Words") */}
                  <Text style={styles.footerWhatWeDo}>
                    Leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other and earning real money while they teach.
                  </Text>

                  {/* Social Media Icons (Sheet Item 1: Social Media Icons: FB, Insta, YouTube, LinkedIn) */}
                  <View style={styles.footerSocialRow}>
                    <Link href={SOCIAL_LINKS.facebook as any} target="_blank" asChild>
                      <TouchableOpacity style={styles.footerSocialBtn} accessibilityRole="link">
                        <Facebook size={18} color="#FFFFFF" />
                      </TouchableOpacity>
                    </Link>
                    <Link href={SOCIAL_LINKS.instagram as any} target="_blank" asChild>
                      <TouchableOpacity style={styles.footerSocialBtn} accessibilityRole="link">
                        <Instagram size={18} color="#FFFFFF" />
                      </TouchableOpacity>
                    </Link>
                    <Link href={SOCIAL_LINKS.linkedin as any} target="_blank" asChild>
                      <TouchableOpacity style={styles.footerSocialBtn} accessibilityRole="link">
                        <Linkedin size={18} color="#FFFFFF" />
                      </TouchableOpacity>
                    </Link>
                    <Link href={SOCIAL_LINKS.youtube as any} target="_blank" asChild>
                      <TouchableOpacity style={styles.footerSocialBtn} accessibilityRole="link">
                        <Youtube size={18} color="#FFFFFF" />
                      </TouchableOpacity>
                    </Link>
                  </View>
                </View>

                {/* Quick Links Column (Sheet Item 1: Page -> Blogs & Guides, About Us, Contact Us) */}
                <View style={styles.footerNavCol}>
                  <Text style={styles.footerNavHeading}>Platform Pages</Text>
                  <Link href="/blogs" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkText}>Blogs & Guides</Text>
                    </TouchableOpacity>
                  </Link>
                  <Link href="/about" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkText}>About Us</Text>
                    </TouchableOpacity>
                  </Link>
                  <Link href="/contact" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkText}>Contact Us</Text>
                    </TouchableOpacity>
                  </Link>
                </View>

                {/* Most Active Categories Footer Col */}
                <View style={styles.footerNavCol}>
                  <Text style={styles.footerNavHeading}>Core Categories</Text>
                  <Link href="/teach" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkTextHighlight}>Teach (Earn & Share)</Text>
                    </TouchableOpacity>
                  </Link>
                  <Link href="/learn" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkTextHighlight}>Learn (Explore Skills)</Text>
                    </TouchableOpacity>
                  </Link>
                  <Link href="/swap" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkTextHighlight}>Swap (Skill Exchange)</Text>
                    </TouchableOpacity>
                  </Link>
                </View>

                {/* App / Web Access Col */}
                <View style={styles.footerNavCol}>
                  <Text style={styles.footerNavHeading}>Get Started</Text>
                  <Link href="/login" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkTextHighlight}>Sign In to Leteski</Text>
                    </TouchableOpacity>
                  </Link>
                  <Link href="/login?flow=signup" asChild>
                    <TouchableOpacity style={styles.footerNavLink} accessibilityRole="link">
                      <Text style={styles.footerNavLinkText}>Create Account</Text>
                    </TouchableOpacity>
                  </Link>
                  <PlayStoreButton variant="footer" />
                </View>
              </View>

              {/* Copyright bar (Sheet Item 1: © 2026 Unted News Desk / Leteski) */}
              <View style={styles.footerBottomBar}>
                <Text style={styles.footerCopyrightText}>
                  © 2026 Leteski. All rights reserved. • Powered by Gizmoverse Private Limited
                </Text>
                <View style={styles.footerLegalLinks}>
                  <Link href="/privacy" asChild>
                    <TouchableOpacity accessibilityRole="link">
                      <Text style={styles.footerLegalText}>Privacy</Text>
                    </TouchableOpacity>
                  </Link>
                  <Text style={styles.footerLegalDot}>•</Text>
                  <Link href="/terms" asChild>
                    <TouchableOpacity accessibilityRole="link">
                      <Text style={styles.footerLegalText}>Terms</Text>
                    </TouchableOpacity>
                  </Link>
                  <Text style={styles.footerLegalDot}>•</Text>
                  <Link href="/contact" asChild>
                    <TouchableOpacity accessibilityRole="link">
                      <Text style={styles.footerLegalText}>Support</Text>
                    </TouchableOpacity>
                  </Link>
                </View>
              </View>
            </footer>
          </>
        )}
      </ScrollView>

      {selectedBlogAuthor && (
        <Suspense fallback={null}>
          <LazyBlogAuthorModal
            visible={!!selectedBlogAuthor}
            author={selectedBlogAuthor}
            onClose={() => setSelectedBlogAuthor(null)}
          />
        </Suspense>
      )}
    </View>
  );
}

// -------------------------------------------------------------
// STYLES
// -------------------------------------------------------------

const headerHtmlStyle: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 100,
  backgroundColor: '#FFFFFF',
  borderBottom: '1px solid #E2E8F0',
  width: '100%',
  boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
};

const footerHtmlStyle: React.CSSProperties = {
  backgroundColor: '#0F172A',
  width: '100%',
  marginTop: 60,
  contentVisibility: 'auto' as any,
  containIntrinsicSize: '1px 500px' as any,
};

const styles = StyleSheet.create({
  pageContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  announcementBar: {
    backgroundColor: '#4338CA',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  announcementBarMobile: {
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  announcementContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  announcementContentMobile: {
    gap: 6,
    flexWrap: 'nowrap',
  },
  announcementText: {
    fontSize: 13,
    color: '#E0E7FF',
    textAlign: 'center',
  },
  announcementTextMobile: {
    fontSize: 11,
    flexShrink: 1,
  },
  boldText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  announcementLink: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: '#FDE047',
    borderRadius: 6,
  },
  announcementLinkMobile: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    flexShrink: 0,
  },
  announcementLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  announcementLinkTextMobile: {
    fontSize: 11,
    fontWeight: '800',
  },

  // Header styles
  headerInner: {
    maxWidth: 1280,
    width: '100%',
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoImageWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    borderWidth: 1.5,
    borderColor: '#EEF2FF',
  },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  footerLogoImageWrapper: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  footerLogoImage: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  logoText: {
    fontSize: 22,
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
    color: '#1E293B',
    letterSpacing: 1,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  navLinkItem: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  navLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  headerAuth: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#6366F1',
    backgroundColor: '#FFFFFF',
  },
  loginBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4F46E5',
  },
  signupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 9,
    backgroundColor: '#6366F1',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  signupBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dashboardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 9,
    backgroundColor: '#10B981',
  },
  dashboardBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  menuToggle: {
    padding: 6,
  },
  headerInnerMobile: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  logoContainerMobile: {
    gap: 8,
  },
  logoImageWrapperMobile: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  logoImageMobile: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  logoTextWrapper: {
    justifyContent: 'center',
  },
  logoTextMobile: {
    fontSize: 18,
    letterSpacing: -0.3,
  },
  headerAuthMobile: {
    gap: 8,
  },
  dashboardBtnMobile: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 4,
  },
  dashboardBtnTextMobile: {
    fontSize: 12,
    fontWeight: '700',
  },
  loginBtnMobile: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 8,
    gap: 4,
  },
  loginBtnTextMobile: {
    fontSize: 12,
    fontWeight: '700',
  },
  mobileNavDropdown: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  mobileSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  mobileSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    outlineStyle: 'none' as any,
  },
  mobileNavHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 1,
    marginTop: 4,
  },
  mobileNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  mobileNavText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  mobileAuthRow: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
  },
  mobileLoginBtn: {
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    borderRadius: 9,
    alignItems: 'center',
  },
  mobileLoginBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Main scroll content
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 0,
  },

  // Hero Section
  heroSection: {
    maxWidth: 1120,
    width: '100%',
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 40,
    alignItems: 'center',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginBottom: 20,
  },
  heroBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  heroTitle: {
    fontSize: 48,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 56,
    letterSpacing: -1,
    marginBottom: 20,
    ...Platform.select({
      web: {
        textRendering: 'optimizeSpeed',
      } as any,
    }),
  },
  heroTitleGradient: {
    color: '#4F46E5',
  },
  heroSubtitle: {
    fontSize: 17,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 27,
    maxWidth: 780,
    marginBottom: 32,
  },
  heroSectionMobile: {
    paddingTop: 28,
    paddingBottom: 24,
  },
  heroTitleMobile: {
    fontSize: 32,
    lineHeight: 38,
    marginBottom: 14,
  },
  heroSubtitleMobile: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  heroActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 40,
  },
  heroPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3730A3',
    paddingVertical: 15,
    paddingHorizontal: 28,
    borderRadius: 12,
    shadowColor: '#3730A3',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  heroPrimaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroBtnMobile: {
    width: '100%',
    maxWidth: 360,
    justifyContent: 'center',
    paddingVertical: 14,
  },
  heroSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 15,
    paddingHorizontal: 26,
    borderRadius: 12,
  },
  heroSecondaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
  },
  heroTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 36,
  },
  heroTagLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  heroTagPill: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  heroTagPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },

  // Stats bar
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    flexWrap: 'wrap',
    gap: 16,
  },
  statsBarMobile: {
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 10,
    borderRadius: 14,
  },
  statItem: {
    alignItems: 'center',
  },
  statItemMobile: {
    width: '45%',
    marginVertical: 4,
  },
  statNumber: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E2E8F0',
  },

  // Common Section Containers
  sectionContainer: {
    maxWidth: 1240,
    width: '100%',
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 48,
    ...Platform.select({
      web: {
        contentVisibility: 'auto',
        containIntrinsicSize: '1px 700px',
      } as any,
    }),
  },
  sectionContainerGray: {
    backgroundColor: '#F1F5F9',
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 48,
    ...Platform.select({
      web: {
        contentVisibility: 'auto',
        containIntrinsicSize: '1px 700px',
      } as any,
    }),
  },
  sectionContainerDark: {
    backgroundColor: '#0F172A',
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 56,
    ...Platform.select({
      web: {
        scrollMarginTop: 80,
        contentVisibility: 'auto',
        containIntrinsicSize: '1px 800px',
      } as any,
    }),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 20,
    marginBottom: 32,
    width: '100%',
  },
  sectionHeaderMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
  },
  sectionHeaderLeft: {
    maxWidth: 680,
    width: '100%',
  },
  sectionHeaderLeftMobile: {
    maxWidth: '100%',
    width: '100%',
  },
  sectionHeaderCenter: {
    alignItems: 'center',
    textAlign: 'center',
    marginBottom: 44,
  },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    marginBottom: 8,
  },
  sectionBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C2410C',
  },
  sectionBadgePurple: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E1B4B',
    borderWidth: 1,
    borderColor: '#3730A3',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 12,
  },
  sectionBadgePurpleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A5B4FC',
  },
  sectionBadgeIndigo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 12,
  },
  sectionBadgeIndigoText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  sectionSubtitleCenter: {
    fontSize: 16,
    color: '#64748B',
    marginTop: 8,
    textAlign: 'center',
    maxWidth: 760,
    width: '100%',
    flexShrink: 1,
    lineHeight: 25,
  },
  featuresSectionContainer: {
    maxWidth: 1240,
    width: '100%',
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 24,
    ...Platform.select({
      web: {
        contentVisibility: 'auto',
        containIntrinsicSize: '1px 600px',
      } as any,
    }),
  },
  featuresGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))',
    gap: 16,
    marginTop: 24,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 22,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
  },
  featureIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  featureDesc: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 20,
  },
  howItWorksClosingTagline: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6366F1',
    marginTop: 20,
    letterSpacing: 0.5,
  },
  exploreMoreWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 36,
  },
  exploreMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#6366F1',
    paddingVertical: 13,
    paddingHorizontal: 32,
    borderRadius: 12,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  exploreMoreBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4F46E5',
  },
  sectionTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  sectionTitleMobile: {
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  sectionTitleWhite: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  sectionTitleWhiteMobile: {
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 15,
    color: '#64748B',
    marginTop: 6,
    maxWidth: 620,
    width: '100%',
    flexShrink: 1,
  },
  sectionSubtitleMobile: {
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: '100%',
    width: '100%',
    flexShrink: 1,
  },
  sectionSubtitleMuted: {
    fontSize: 16,
    color: '#94A3B8',
    marginTop: 8,
    textAlign: 'center',
    maxWidth: 680,
    width: '100%',
    flexShrink: 1,
  },

  // Filter pills
  filterPillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterPill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },

  // Cards Grid
  cardsGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
    gap: 16,
  },
  cardsGridThree: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
    gap: 20,
  },
  cardsGridTwo: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
    gap: 20,
    maxWidth: 1240,
    marginHorizontal: 'auto',
  },

  // Latest Post Cards
  postCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  postAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    resizeMode: 'cover',
  },
  postAuthorInfo: {
    flex: 1,
  },
  postAuthorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  postAuthorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  postAuthorRole: {
    fontSize: 12,
    color: '#64748B',
  },
  postTagBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  postTagBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4F46E5',
  },
  postTime: {
    fontSize: 11,
    color: '#94A3B8',
  },

  swapBoxOffering: {
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  swapBoxWants: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  swapBoxLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  swapOfferingLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
    letterSpacing: 0.5,
  },
  swapWantsLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
    letterSpacing: 0.5,
  },
  swapBadgeTech: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
    backgroundColor: '#BBF7D0',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  swapBadgeLang: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1E40AF',
    backgroundColor: '#BFDBFE',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  swapOfferingTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#14532D',
  },
  swapWantsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E3A8A',
  },
  swapDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  swapDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  swapDividerCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  postCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
  },
  postRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  postRatingText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  postReviewsText: {
    fontWeight: '400',
    color: '#64748B',
  },
  postSwapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  postSwapBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },

  // Main Category Blocks (Dark Section)
  mainCategoryBlock: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    marginBottom: 48,
    width: '100%',
  },
  mainCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
  },
  mainCategoryIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainCategoryTitleGroup: {
    flex: 1,
  },
  mainCategoryNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: '#818CF8',
    letterSpacing: 1.5,
  },
  mainCategoryTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  mainCategoryTitleMobile: {
    fontSize: 19,
    lineHeight: 25,
  },
  mainCategoryTagline: {
    fontSize: 13,
    color: '#94A3B8',
  },

  // Sub Category Grid
  subCategoryGrid: {
    display: 'grid' as any,
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
    gap: 16,
  },
  subCategoryCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  subCategoryImage: {
    width: '100%',
    aspectRatio: 370 / 140,
    backgroundColor: '#334155',
    resizeMode: 'cover',
  },
  subCategoryContent: {
    padding: 18,
  },
  subCategoryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  subCategoryTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
  },
  subCategoryCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34D399',
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  subCategorySkillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  subCategorySkillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  subCategorySkillText: {
    fontSize: 12,
    color: '#CBD5E1',
    fontWeight: '500',
  },
  subCategoryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  subCategoryActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#818CF8',
  },

  // Social Sections
  socialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 28,
  },
  socialBrandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  socialBrandTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
  },
  socialBrandSubtitle: {
    fontSize: 14,
    color: '#64748B',
  },
  instagramIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E1306C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  facebookIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1877F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  youtubeIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FF0000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialFollowBtnIg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E1306C',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  socialFollowBtnFb: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1877F2',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  socialFollowBtnYt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FF0000',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  socialFollowBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Instagram Cards
  igCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    position: 'relative',
  },
  igImage: {
    width: '100%',
    height: 220,
    backgroundColor: '#F1F5F9',
  },
  igBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  igBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  igContent: {
    padding: 16,
  },
  igAuthor: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
    marginBottom: 4,
  },
  igCaption: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
    marginBottom: 12,
  },
  igMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
  },
  igMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  igMetricText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  // Facebook Cards
  fbCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  fbCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  fbAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E2E8F0',
  },
  fbAuthorGroup: {
    flex: 1,
  },
  fbAuthorName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  fbTime: {
    fontSize: 12,
    color: '#94A3B8',
  },
  fbTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
    lineHeight: 22,
  },
  fbBody: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 21,
    marginBottom: 16,
  },
  fbCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
  },
  fbStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fbStatText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  // YouTube Cards
  ytCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ytThumbnailWrapper: {
    position: 'relative',
    width: '100%',
    height: 190,
    backgroundColor: '#0F172A',
  },
  ytThumbnail: {
    width: '100%',
    height: '100%',
  },
  ytPlayOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ytPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(239, 68, 68, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  ytDurationBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  ytDurationText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ytCategoryBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#FF0000',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  ytCategoryText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  ytContent: {
    padding: 16,
  },
  ytTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 20,
    marginBottom: 6,
  },
  ytViews: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },

  // How it works
  howItWorksSection: {
    maxWidth: 1120,
    width: '100%',
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 60,
    alignItems: 'center',
    ...Platform.select({
      web: {
        contentVisibility: 'auto',
        containIntrinsicSize: '1px 500px',
      } as any,
    }),
  },
  howItWorksPre: {
    fontSize: 13,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  howItWorksTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 40,
  },
  howItWorksTitleMobile: {
    fontSize: 24,
    lineHeight: 30,
    marginBottom: 28,
  },
  howStepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 40,
    width: '100%',
  },
  howStepsRowMobile: {
    flexDirection: 'column',
    gap: 24,
  },
  howStepCard: {
    flex: 1,
    minWidth: 260,
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    textAlign: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
  },
  howStepCardMobile: {
    width: '100%',
    maxWidth: '100%',
    minWidth: '100%',
  },
  howStepNumberBadge: {
    position: 'absolute',
    top: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  howStepNumberText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  howStepTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 14,
    marginBottom: 8,
  },
  howStepDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  howStepArrow: {
    paddingHorizontal: 4,
  },
  ctaBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#6366F1',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  ctaBannerBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Footer (Sheet Item 1)
  footerInner: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 40,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 40,
    justifyContent: 'space-between',
  },
  footerMainCol: {
    flex: 2,
    minWidth: 280,
  },
  footerLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  footerLogoText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  footerWhatWeDo: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 22,
    maxWidth: 380,
    marginBottom: 20,
  },
  footerSocialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  footerSocialBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNavCol: {
    flex: 1,
    minWidth: 160,
  },
  footerNavHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  footerNavLink: {
    paddingVertical: 6,
  },
  footerNavLinkText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  footerNavLinkTextHighlight: {
    fontSize: 13,
    color: '#818CF8',
    fontWeight: '700',
  },
  footerBottomBar: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
    width: '100%',
  },
  footerCopyrightText: {
    fontSize: 12,
    color: '#64748B',
  },
  footerLegalLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerLegalText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  footerLegalDot: {
    color: '#475569',
  },

  /* HOME BLOGS SECTION */
  homeBlogsSection: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 64,
    paddingBottom: 48,
    ...Platform.select({
      web: {
        contentVisibility: 'auto',
        containIntrinsicSize: '1px 600px',
      } as any,
    }),
  },
  homeBlogsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -12,
    marginTop: 32,
  },
  homeBlogCard: {
    paddingHorizontal: 12,
    marginBottom: 24,
  },
  homeBlogCard1Col: {
    width: '100%',
  },
  homeBlogCard2Col: {
    width: '50%',
  },
  homeBlogCard3Col: {
    width: '33.333%',
  },
  homeBlogCoverWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  homeBlogCover: {
    width: '100%',
    height: '100%',
    aspectRatio: 16 / 9,
  },
  homeBlogBadgeWrap: {
    position: 'absolute',
    top: 12,
    left: 12,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  homeBlogBody: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#E2E8F0',
    padding: 18,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  homeBlogMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  metaDot: {
    fontSize: 12,
    color: '#94A3B8',
    marginHorizontal: 6,
  },
  metaDateText: {
    fontSize: 12,
    color: '#64748B',
  },
  homeBlogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
    marginBottom: 8,
  },
  homeBlogExcerpt: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 16,
  },
  homeBlogFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  authorRowSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  authorAvatarSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  authorNameSmall: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  cardReadLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardReadLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  viewAllBlogsWrapper: {
    alignItems: 'center',
    marginTop: 16,
  },
  viewAllBlogsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#4F46E5',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    shadowColor: '#4F46E5',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  viewAllBlogsBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  faqSectionContainer: {
    backgroundColor: '#F8FAFC',
    paddingVertical: 72,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  faqInnerContainer: {
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
  },
  faqList: {
    marginTop: 36,
    gap: 14,
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  faqCardExpanded: {
    borderColor: '#C7D2FE',
    backgroundColor: '#FFFFFF',
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  faqHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 12,
  },
  faqQuestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  faqNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faqNumberBadgeActive: {
    backgroundColor: '#EEF2FF',
  },
  faqNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  faqNumberTextActive: {
    color: '#4F46E5',
  },
  faqQuestionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
    lineHeight: 22,
  },
  faqQuestionTextExpanded: {
    color: '#4338CA',
  },
  faqIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faqIconCircleActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  faqAnswerContainer: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingLeft: 62,
  },
  faqParagraph: {
    fontSize: 14.5,
    lineHeight: 24,
    color: '#475569',
    marginBottom: 10,
  },
});
