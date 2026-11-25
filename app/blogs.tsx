import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Platform,
  Linking,
  useWindowDimensions,
  Modal,
} from 'react-native';
import Head from 'expo-router/head';
import { useRouter } from 'expo-router';
import {
  Search,
  BookOpen,
  Clock,
  ArrowRight,
  ArrowLeft,
  X,
  Share2,
  Sparkles,
  CheckCircle2,
  Tag,
  LogIn,
  Layers,
  ChevronRight,
  Compass,
  Menu,
  Facebook,
  Instagram,
  Youtube,
  Linkedin,
} from 'lucide-react-native';
import { BLOG_POSTS, BLOG_CATEGORIES, BlogPost, getPersistedBlogs } from '@/constants/blogs';
import { useAuth } from '@/providers/auth';

const APP_LOGO = Platform.OS === 'web'
  ? { uri: '/logo-web.webp' }
  : require('@/assets/images/logo-web.webp');

const SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/profile.php?id=61596870262574',
  instagram: 'https://www.instagram.com/leteski_/',
  linkedin: 'https://www.linkedin.com/company/144158051/',
  youtube: 'https://www.youtube.com/@Leteski',
};

const headerHtmlStyle: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 999,
  backgroundColor: '#FFFFFF',
  borderBottom: '1px solid #E2E8F0',
  width: '100%',
  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)',
};

const footerHtmlStyle: React.CSSProperties = {
  backgroundColor: '#0A0F1D',
  width: '100%',
  borderTop: '1px solid #1E293B',
  paddingTop: '64px',
  paddingBottom: '32px',
};

export default function BlogsPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();

  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;

  const [blogList, setBlogList] = useState<BlogPost[]>(BLOG_POSTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeArticle, setActiveArticle] = useState<BlogPost | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Sync with persisted / admin-uploaded blogs
  useEffect(() => {
    let isMounted = true;
    const fetchPersisted = async () => {
      const stored = await getPersistedBlogs();
      if (isMounted && stored && stored.length > 0) {
        setBlogList(stored);
      }
    };
    fetchPersisted();

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('leteski:blogs-updated', fetchPersisted);
      return () => {
        isMounted = false;
        window.removeEventListener('leteski:blogs-updated', fetchPersisted);
      };
    }
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLoginPress = () => {
    router.push('/login');
  };

  const handleSignUpPress = () => {
    router.push('/login');
  };

  const handleDashboardPress = () => {
    router.push('/(tabs)/home');
  };

  // Filter blog posts by search query and category
  const filteredPosts = useMemo(() => {
    return blogList.filter((post) => {
      if (selectedCategory !== 'All' && post.category !== selectedCategory) {
        return false;
      }
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.author.name.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [blogList, searchQuery, selectedCategory]);

  const featuredPost = useMemo(() => {
    return blogList.find((p) => p.featured) || blogList[0];
  }, [blogList]);

  const handleShare = (post: BlogPost) => {
    if (typeof window !== 'undefined' && window.navigator && window.navigator.clipboard) {
      const shareUrl = `https://leteski.com/blogs#${post.slug}`;
      window.navigator.clipboard.writeText(shareUrl).then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      });
    }
  };

  const jsonLdSchema = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Leteski Blog & Guides',
    url: 'https://leteski.com/blogs',
    description:
      'Explore tutorials, guides, and stories on peer-to-peer skill swapping, live group classes, and credit economics.',
    publisher: {
      '@type': 'Organization',
      name: 'Leteski',
      logo: {
        '@type': 'ImageObject',
        url: 'https://leteski.com/icon.png',
      },
    },
    blogPost: BLOG_POSTS.map((post) => ({
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      image: post.coverImage,
      datePublished: '2026-11-20',
      author: {
        '@type': 'Person',
        name: post.author.name,
        jobTitle: post.author.role,
      },
      url: `https://leteski.com/blogs#${post.slug}`,
    })),
  };

  return (
    <>
      <Head>
        <title>Leteski Blog & Guides — Stories & Insights for Skill Swappers</title>
        <meta
          name="description"
          content="Learn how to barter skills, teach profitable live classes, and master peer-to-peer education on Leteski. Discover actionable guides and community success stories."
        />
        <meta name="keywords" content="skill swap blog, peer learning guides, live online teaching, credit economy, barter education tutorials" />
        <link rel="canonical" href="https://leteski.com/blogs" />
        <meta property="og:title" content="Leteski Blog & Guides — Master the Art of Skill Swapping" />
        <meta
          property="og:description"
          content="Actionable guides, community success stories, and insider tips for trading skills and earning on Leteski."
        />
        <meta property="og:image" content="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?fit=crop&w=1200&h=630&q=85&auto=format" />
        <meta property="og:url" content="https://leteski.com/blogs" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Leteski Blog & Guides" />
        <meta name="twitter:description" content="Master skill swapping and teaching on Leteski." />
        <meta name="twitter:image" content="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?fit=crop&w=1200&h=630&q=85&auto=format" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }} />
      </Head>

      <View style={styles.pageRoot}>
        {/* ============================================================= */}
        {/* TOP ANNOUNCEMENT BANNER (Same as Homepage) */}
        {/* ============================================================= */}
        <View style={styles.topAnnouncement}>
          <View style={styles.announcementInner}>
            <Text style={styles.announcementText}>
              Welcome to <Text style={styles.boldText}>Leteski.com</Text> — Trade your skills, grow together, 100% peer-to-peer!
            </Text>
            <TouchableOpacity onPress={handleLoginPress} style={styles.announcementLink}>
              <Text style={styles.announcementLinkText}>Join Platform →</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================= */}
        {/* HEADER / NAVIGATION (Exact same as Homepage) */}
        {/* ============================================================= */}
        <header style={headerHtmlStyle}>
          <View style={styles.headerInner}>
            {/* Logo with homepage link */}
            <TouchableOpacity
              style={styles.logoContainer}
              onPress={() => router.push('/')}
              activeOpacity={0.8}
            >
              <View style={styles.logoImageWrapper}>
                <Image
                  source={APP_LOGO}
                  style={styles.logoImage}
                  resizeMode="contain"
                  {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto', fetchPriority: 'high' } : {})}
                />
              </View>
              <View>
                <Text style={styles.logoText}>
                  Leteski<Text style={styles.logoHighlight}>.com</Text>
                </Text>
                <Text style={styles.logoTagline}>SKILL EXCHANGE PLATFORM</Text>
              </View>
            </TouchableOpacity>

            {/* Platform Pages Navigation Links */}
            {!isMobile && (
              <View style={styles.navLinks}>
                <TouchableOpacity
                  style={styles.navLinkItem}
                  onPress={() => router.push('/about')}
                >
                  <Text style={styles.navLinkText}>About Us</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.navLinkItem, styles.navLinkItemActive]}
                  onPress={() => router.push('/blogs')}
                >
                  <Text style={[styles.navLinkText, styles.navLinkTextActive]}>Blogs</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.navLinkItem}
                  onPress={() => router.push('/contact')}
                >
                  <Text style={styles.navLinkText}>Contact Us</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.navLinkItem}
                  onPress={() => router.push('/privacy')}
                >
                  <Text style={styles.navLinkText}>Privacy Policy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.navLinkItem}
                  onPress={() => router.push('/terms')}
                >
                  <Text style={styles.navLinkText}>Terms of Service</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.navLinkItem}
                  onPress={() => router.push('/help')}
                >
                  <Text style={styles.navLinkText}>Help & Support</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Login / Auth Action Buttons */}
            <View style={styles.headerAuth}>
              {isAuthenticated ? (
                <TouchableOpacity style={styles.dashboardBtn} onPress={handleDashboardPress} activeOpacity={0.85}>
                  <Compass size={16} color="#FFFFFF" />
                  <Text style={styles.dashboardBtnText}>Open Platform</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.authBtnGroup}>
                  <TouchableOpacity style={styles.loginBtn} onPress={handleLoginPress} activeOpacity={0.85}>
                    <LogIn size={15} color="#4F46E5" />
                    <Text style={styles.loginBtnText}>Log In</Text>
                  </TouchableOpacity>
                  {!isMobile && (
                    <TouchableOpacity style={styles.signupBtn} onPress={handleSignUpPress} activeOpacity={0.85}>
                      <Text style={styles.signupBtnText}>Get Started</Text>
                      <ArrowRight size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Mobile Hamburger Menu Toggle */}
              {isMobile && (
                <TouchableOpacity
                  style={styles.menuToggle}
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
              <Text style={styles.mobileNavHeader}>Platform Pages</Text>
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
                style={[styles.mobileNavItem, styles.mobileNavItemActive]}
                onPress={() => {
                  setMobileMenuOpen(false);
                  router.push('/blogs');
                }}
              >
                <Text style={[styles.mobileNavText, styles.mobileNavTextActive]}>Blogs & Guides</Text>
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
                  router.push('/privacy');
                }}
              >
                <Text style={styles.mobileNavText}>Privacy Policy</Text>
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
                <TouchableOpacity style={styles.mobileLoginBtn} onPress={handleLoginPress}>
                  <Text style={styles.mobileLoginBtnText}>Log In to Account</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </header>

        {/* ============================================================= */}
        {/* MAIN SCROLLABLE CONTENT */}
        {/* ============================================================= */}
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
          {/* HERO SECTION */}
          <View style={styles.heroSection}>
            <View style={styles.heroBadge}>
              <Sparkles size={14} color="#6366F1" />
              <Text style={styles.heroBadgeText}>Leteski Knowledge Hub</Text>
            </View>
            <Text style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>Stories, Guides & Insights for Skill Swappers</Text>
            <Text style={[styles.heroSubtitle, isMobile && styles.heroSubtitleMobile]}>
              Practical guides to help you master 1-on-1 swaps, launch live group classes, build credit wealth, and learn anything from real practitioners worldwide.
            </Text>

            {/* Search bar */}
            <View style={[styles.searchContainer, isMobile && styles.searchContainerMobile]}>
              <Search size={18} color="#94A3B8" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search tutorials, topics, or authors..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
                  <X size={16} color="#64748B" />
                </TouchableOpacity>
              )}
            </View>

            {/* Category Pills - Responsive Wrapped Grid on Mobile / Centered on Desktop */}
            <View style={styles.categoryPillsWrapper}>
              {BLOG_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.categoryPill, isActive && styles.categoryPillActive]}
                    onPress={() => setSelectedCategory(cat)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.categoryPillText, isActive && styles.categoryPillTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* FEATURED SPOTLIGHT ARTICLE (When 'All' selected and no search) */}
          {selectedCategory === 'All' && searchQuery.trim() === '' && featuredPost && (
            <View style={styles.featuredContainer}>
              <View style={styles.featuredBadgeRow}>
                <Tag size={13} color="#4F46E5" />
                <Text style={styles.featuredBadgeText}>FEATURED ARTICLE</Text>
              </View>

              <TouchableOpacity
                style={[styles.featuredCard, isDesktop && styles.featuredCardDesktop]}
                onPress={() => setActiveArticle(featuredPost)}
                activeOpacity={0.9}
              >
                <Image
                  source={{ uri: featuredPost.coverImage }}
                  style={[styles.featuredCover, isDesktop && styles.featuredCoverDesktop, isMobile && styles.featuredCoverMobile]}
                  resizeMode="cover"
                  {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto' } : {})}
                />
                <View style={[styles.featuredBody, isMobile && styles.featuredBodyMobile]}>
                  <View style={styles.cardMetaRow}>
                    <View style={[styles.categoryBadge, { backgroundColor: '#EEF2FF' }]}>
                      <Text style={[styles.categoryBadgeText, { color: featuredPost.categoryColor }]}>
                        {featuredPost.category}
                      </Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Clock size={13} color="#64748B" />
                      <Text style={styles.metaText}>{featuredPost.readTime}</Text>
                    </View>
                  </View>

                  <Text style={[styles.featuredTitle, isMobile && styles.featuredTitleMobile]}>{featuredPost.title}</Text>
                  <Text style={[styles.featuredExcerpt, isMobile && styles.featuredExcerptMobile]}>{featuredPost.excerpt}</Text>

                  <View style={[styles.featuredFooter, isMobile && styles.featuredFooterMobile]}>
                    <View style={styles.authorRow}>
                      <Image
                        source={{ uri: featuredPost.author.avatar }}
                        style={styles.authorAvatar}
                        resizeMode="cover"
                        {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto' } : {})}
                      />
                      <View>
                        <Text style={styles.authorName}>{featuredPost.author.name}</Text>
                        <Text style={styles.authorRole}>{featuredPost.author.role}</Text>
                      </View>
                    </View>

                    <View style={styles.readMoreBtn}>
                      <Text style={styles.readMoreBtnText}>Read Full Article</Text>
                      <ArrowRight size={15} color="#4F46E5" />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* ARTICLES GRID */}
          <View style={styles.articlesSection}>
            <View style={styles.sectionHeadingRow}>
              <View>
                <Text style={styles.sectionHeadingTitle}>
                  {selectedCategory === 'All' ? 'All Articles & Guides' : `${selectedCategory} Guides`}
                </Text>
                <Text style={styles.sectionHeadingSub}>
                  Showing {filteredPosts.length} {filteredPosts.length === 1 ? 'article' : 'articles'}
                </Text>
              </View>
            </View>

            {filteredPosts.length === 0 ? (
              <View style={styles.emptyState}>
                <BookOpen size={48} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No articles found</Text>
                <Text style={styles.emptyText}>Try searching for a different keyword or select another category filter.</Text>
                <TouchableOpacity
                  style={styles.resetSearchBtn}
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                >
                  <Text style={styles.resetSearchBtnText}>Reset Filters</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.gridContainer}>
                {filteredPosts.map((post) => (
                  <TouchableOpacity
                    key={post.id}
                    style={[styles.postCard, isDesktop ? styles.postCard3Col : isTablet ? styles.postCard2Col : styles.postCard1Col]}
                    onPress={() => setActiveArticle(post)}
                    activeOpacity={0.88}
                  >
                    <View style={styles.postCoverWrapper}>
                      <Image
                        source={{ uri: post.coverImage }}
                        style={styles.postCover}
                        resizeMode="cover"
                        {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto' } : {})}
                      />
                      <View style={styles.postCategoryBadgeWrap}>
                        <View style={[styles.categoryBadge, { backgroundColor: '#FFFFFF' }]}>
                          <Text style={[styles.categoryBadgeText, { color: post.categoryColor }]}>{post.category}</Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.postBody}>
                      <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                          <Clock size={12} color="#64748B" />
                          <Text style={styles.metaText}>{post.readTime}</Text>
                        </View>
                        <Text style={styles.metaDot}>•</Text>
                        <Text style={styles.metaDateText}>{post.publishedAt}</Text>
                      </View>

                      <Text style={styles.postTitle} numberOfLines={2}>
                        {post.title}
                      </Text>
                      <Text style={styles.postExcerpt} numberOfLines={3}>
                        {post.excerpt}
                      </Text>

                      <View style={styles.postCardFooter}>
                        <View style={styles.authorRowSmall}>
                          <Image
                            source={{ uri: post.author.avatar }}
                            style={styles.authorAvatarSmall}
                            resizeMode="cover"
                            {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto' } : {})}
                          />
                          <Text style={styles.authorNameSmall} numberOfLines={1}>
                            {post.author.name}
                          </Text>
                        </View>

                        <View style={styles.cardReadLink}>
                          <Text style={styles.cardReadLinkText}>Read</Text>
                          <ChevronRight size={14} color="#4F46E5" />
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* CTA BANNER (No "free" mentions) */}
          <View style={[styles.ctaBanner, isMobile && styles.ctaBannerMobile]}>
            <View style={styles.ctaBannerInner}>
              <View style={styles.ctaBadge}>
                <Layers size={14} color="#10B981" />
                <Text style={styles.ctaBadgeText}>Join 15,000+ Learners</Text>
              </View>
              <Text style={[styles.ctaTitle, isMobile && styles.ctaTitleMobile]}>Ready to swap your first skill on Leteski?</Text>
              <Text style={[styles.ctaSubtitle, isMobile && styles.ctaSubtitleMobile]}>
                Join today, list what you can teach, connect with expert mentors, and book your first 1-on-1 swap or live group class.
              </Text>
              <TouchableOpacity style={[styles.ctaButton, isMobile && styles.ctaButtonMobile]} onPress={handleLoginPress} activeOpacity={0.88}>
                <Text style={styles.ctaButtonText}>Get Started</Text>
                <ArrowRight size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* ============================================================= */}
          {/* FOOTER (Exact same as Homepage) */}
          {/* ============================================================= */}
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
                      {...(Platform.OS === 'web' ? { loading: 'eager', decoding: 'auto' } : {})}
                    />
                  </View>
                  <Text style={styles.footerLogoText}>
                    Leteski<Text style={styles.logoHighlight}>.com</Text>
                  </Text>
                </View>

                {/* What we do in 25 to 40 Words */}
                <Text style={styles.footerWhatWeDo}>
                  leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other and earning real money while they teach.
                </Text>

                {/* Social Media Icons: FB, Insta, YouTube, LinkedIn */}
                <View style={styles.footerSocialRow}>
                  <TouchableOpacity
                    style={styles.footerSocialBtn}
                    onPress={() => Linking.openURL(SOCIAL_LINKS.facebook)}
                  >
                    <Facebook size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.footerSocialBtn}
                    onPress={() => Linking.openURL(SOCIAL_LINKS.instagram)}
                  >
                    <Instagram size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.footerSocialBtn}
                    onPress={() => Linking.openURL(SOCIAL_LINKS.linkedin)}
                  >
                    <Linkedin size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.footerSocialBtn}
                    onPress={() => Linking.openURL(SOCIAL_LINKS.youtube)}
                  >
                    <Youtube size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Platform Pages Column */}
              <View style={styles.footerNavCol}>
                <Text style={styles.footerNavHeading}>Platform Pages</Text>
                <TouchableOpacity onPress={() => router.push('/about')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>About Us</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/blogs')} style={styles.footerNavLink}>
                  <Text style={[styles.footerNavLinkText, styles.footerNavLinkActive]}>Blogs & Guides</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/contact')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Contact Us</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/privacy')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Privacy Policy</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/terms')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Terms of Service</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/help')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Help & Support</Text>
                </TouchableOpacity>
              </View>

              {/* Core Categories Column */}
              <View style={styles.footerNavCol}>
                <Text style={styles.footerNavHeading}>Core Categories</Text>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Technology & Web Dev</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>UI/UX Design Systems</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Spoken English & Languages</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Business & Leadership</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>AI & Machine Learning</Text>
                </TouchableOpacity>
              </View>

              {/* Get Started Column */}
              <View style={styles.footerNavCol}>
                <Text style={styles.footerNavHeading}>Get Started</Text>
                <TouchableOpacity onPress={handleLoginPress} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkTextHighlight}>Sign In to Leteski</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSignUpPress} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Create Account</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.footerNavLink}>
                  <Text style={styles.footerNavLinkText}>Explore Community</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Copyright bottom bar */}
            <View style={styles.footerBottomBar}>
              <Text style={styles.footerCopyrightText}>
                © 2026 Leteski. All rights reserved. • Powered by Gizmoverse Private Limited
              </Text>
              <View style={styles.footerLegalLinks}>
                <TouchableOpacity onPress={() => router.push('/privacy')}>
                  <Text style={styles.footerLegalText}>Privacy Policy</Text>
                </TouchableOpacity>
                <Text style={styles.footerLegalDot}>•</Text>
                <TouchableOpacity onPress={() => router.push('/terms')}>
                  <Text style={styles.footerLegalText}>Terms of Service</Text>
                </TouchableOpacity>
                <Text style={styles.footerLegalDot}>•</Text>
                <TouchableOpacity onPress={() => router.push('/help')}>
                  <Text style={styles.footerLegalText}>Security</Text>
                </TouchableOpacity>
                <Text style={styles.footerLegalDot}>•</Text>
                <TouchableOpacity onPress={() => router.push('/')}>
                  <Text style={styles.footerLegalText}>Sitemap</Text>
                </TouchableOpacity>
              </View>
            </View>
          </footer>
        </ScrollView>
      </View>

      {/* ============================================================= */}
      {/* FULL ARTICLE READER MODAL */}
      {/* ============================================================= */}
      {activeArticle && (
        <Modal visible={true} animationType="slide" transparent={false} onRequestClose={() => setActiveArticle(null)}>
          <View style={styles.modalRoot}>
            {/* Modal Navigation Bar */}
            <View style={styles.modalNavBar}>
              <TouchableOpacity style={styles.modalBackBtn} onPress={() => setActiveArticle(null)}>
                <ArrowLeft size={18} color="#0F172A" />
                <Text style={styles.modalBackText}>Back to Articles</Text>
              </TouchableOpacity>

              <View style={styles.modalNavActions}>
                <TouchableOpacity style={styles.modalShareBtn} onPress={() => handleShare(activeArticle)}>
                  <Share2 size={16} color="#4F46E5" />
                  <Text style={styles.modalShareText}>{copySuccess ? 'Link Copied!' : 'Share Article'}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setActiveArticle(null)}>
                  <X size={20} color="#64748B" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Article Content */}
            <ScrollView style={styles.modalScrollView} contentContainerStyle={styles.modalContentContainer}>
              <View style={[styles.articleHeader, isMobile && styles.articleHeaderMobile]}>
                <View style={[styles.categoryBadge, { backgroundColor: '#EEF2FF', alignSelf: 'flex-start', marginBottom: 16 }]}>
                  <Text style={[styles.categoryBadgeText, { color: activeArticle.categoryColor }]}>
                    {activeArticle.category}
                  </Text>
                </View>

                <Text style={[styles.articleTitle, isMobile && styles.articleTitleMobile]}>{activeArticle.title}</Text>

                <View style={[styles.articleAuthorCard, isMobile && styles.articleAuthorCardMobile]}>
                  <Image source={{ uri: activeArticle.author.avatar }} style={styles.articleAuthorAvatar} resizeMode="cover" />
                  <View style={{ flex: 1, minWidth: 150 }}>
                    <Text style={styles.articleAuthorName}>{activeArticle.author.name}</Text>
                    <Text style={styles.articleAuthorRole}>{activeArticle.author.role}</Text>
                  </View>
                  <View style={styles.articleDateWrap}>
                    <Text style={styles.articleDateText}>{activeArticle.publishedAt}</Text>
                    <Text style={styles.articleReadTimeText}>{activeArticle.readTime}</Text>
                  </View>
                </View>
              </View>

              <Image source={{ uri: activeArticle.coverImage }} style={[styles.articleHeroImage, isMobile && styles.articleHeroImageMobile]} resizeMode="cover" />

              <View style={[styles.articleBodyContainer, isMobile && styles.articleBodyContainerMobile]}>
                <Text style={[styles.articleLeadParagraph, isMobile && styles.articleLeadParagraphMobile]}>{activeArticle.excerpt}</Text>

                {activeArticle.content.map((sec, idx) => (
                  <View key={idx} style={styles.articleSection}>
                    {sec.heading && <Text style={[styles.articleHeading, isMobile && styles.articleHeadingMobile]}>{sec.heading}</Text>}

                    {sec.paragraphs.map((p, pIdx) => (
                      <Text key={pIdx} style={[styles.articleParagraph, isMobile && styles.articleParagraphMobile]}>
                        {p}
                      </Text>
                    ))}

                    {sec.quote && (
                      <View style={styles.articleQuoteBox}>
                        <Text style={styles.articleQuoteText}>“{sec.quote}”</Text>
                      </View>
                    )}

                    {sec.keyTakeaways && sec.keyTakeaways.length > 0 && (
                      <View style={styles.takeawaysCard}>
                        <Text style={styles.takeawaysTitle}>Key Takeaways</Text>
                        {sec.keyTakeaways.map((item, tIdx) => (
                          <View key={tIdx} style={styles.takeawayItem}>
                            <CheckCircle2 size={16} color="#10B981" style={{ marginTop: 2 }} />
                            <Text style={styles.takeawayText}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                ))}

                {/* Tags */}
                <View style={styles.tagsContainer}>
                  <Text style={styles.tagsLabel}>Tags:</Text>
                  {activeArticle.tags.map((tag) => (
                    <View key={tag} style={styles.tagPill}>
                      <Text style={styles.tagPillText}>#{tag}</Text>
                    </View>
                  ))}
                </View>

                {/* Article Footer CTA (No "free" mentions) */}
                <View style={styles.articleFooterCta}>
                  <Text style={styles.articleFooterCtaTitle}>Put this guide into practice on Leteski</Text>
                  <Text style={styles.articleFooterCtaSub}>
                    Connect with peer learners or teach a live class to earn credits today.
                  </Text>
                  <TouchableOpacity
                    style={styles.articleFooterBtn}
                    onPress={() => {
                      setActiveArticle(null);
                      router.push('/login');
                    }}
                  >
                    <Text style={styles.articleFooterBtnText}>Start Swapping Now</Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  pageRoot: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 0,
  },

  /* TOP ANNOUNCEMENT BANNER */
  topAnnouncement: {
    backgroundColor: '#312E81',
    paddingVertical: 7,
    paddingHorizontal: 16,
    width: '100%',
  },
  announcementInner: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  announcementText: {
    fontSize: 12,
    color: '#E0E7FF',
    textAlign: 'center',
  },
  boldText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  announcementLink: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  announcementLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FDE047',
  },

  /* HEADER */
  headerInner: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoImageWrapper: {
    width: 38,
    height: 38,
    borderRadius: 8,
    overflow: 'hidden',
  },
  logoImage: {
    width: 38,
    height: 38,
  },
  logoText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  logoHighlight: {
    color: '#6366F1',
  },
  logoTagline: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navLinkItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  navLinkItemActive: {
    backgroundColor: '#EEF2FF',
  },
  navLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  navLinkTextActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  headerAuth: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dashboardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4338CA',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 9,
  },
  dashboardBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  authBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  loginBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  signupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 9,
    backgroundColor: '#4F46E5',
  },
  signupBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  menuToggle: {
    padding: 6,
    marginLeft: 6,
  },
  mobileNavDropdown: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  mobileNavHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  mobileNavItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  mobileNavItemActive: {
    backgroundColor: '#EEF2FF',
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  mobileNavText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  mobileNavTextActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  mobileAuthRow: {
    paddingTop: 12,
  },
  mobileLoginBtn: {
    backgroundColor: '#4F46E5',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  mobileLoginBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* HERO */
  heroSection: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 28,
    alignItems: 'center',
    textAlign: 'center',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    marginBottom: 16,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 36,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: -0.8,
    maxWidth: 780,
    marginBottom: 14,
    lineHeight: 44,
  },
  heroTitleMobile: {
    fontSize: 26,
    lineHeight: 32,
    marginBottom: 10,
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 680,
    marginBottom: 28,
  },
  heroSubtitleMobile: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 20,
  },
  searchContainer: {
    width: '100%',
    maxWidth: 580,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    marginBottom: 24,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  searchContainerMobile: {
    height: 44,
    paddingHorizontal: 12,
    marginBottom: 18,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#0F172A',
    outlineWidth: 0 as any,
  },
  searchClearBtn: {
    padding: 4,
  },
  categoryPillsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 820,
    paddingHorizontal: 8,
  },
  categoryScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  categoryPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  /* FEATURED CARD */
  featuredContainer: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 40,
  },
  featuredBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  featuredBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
    letterSpacing: 0.8,
  },
  featuredCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  featuredCardDesktop: {
    flexDirection: 'row',
  },
  featuredCover: {
    width: '100%',
    height: 240,
  },
  featuredCoverDesktop: {
    width: '48%',
    height: 360,
  },
  featuredCoverMobile: {
    height: 200,
  },
  featuredBody: {
    flex: 1,
    padding: 28,
    justifyContent: 'space-between',
  },
  featuredBodyMobile: {
    padding: 16,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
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
  featuredTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 32,
    marginBottom: 12,
  },
  featuredTitleMobile: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 8,
  },
  featuredExcerpt: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 20,
  },
  featuredExcerptMobile: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  featuredFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  featuredFooterMobile: {
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 12,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  authorRole: {
    fontSize: 12,
    color: '#64748B',
  },
  readMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  readMoreBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },

  /* ARTICLES SECTION */
  articlesSection: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 56,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  sectionHeadingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionHeadingSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -12,
  },
  postCard: {
    paddingHorizontal: 12,
    marginBottom: 24,
  },
  postCard1Col: {
    width: '100%',
  },
  postCard2Col: {
    width: '50%',
  },
  postCard3Col: {
    width: '33.333%',
  },
  postCoverWrapper: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    overflow: 'hidden',
  },
  postCover: {
    width: '100%',
    height: '100%',
    aspectRatio: 16 / 9,
  },
  postCategoryBadgeWrap: {
    position: 'absolute',
    top: 12,
    left: 12,
  },
  postBody: {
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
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
  postTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
    marginBottom: 8,
  },
  postExcerpt: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 16,
  },
  postCardFooter: {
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
    gap: 2,
  },
  cardReadLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },

  /* EMPTY STATE */
  emptyState: {
    padding: 48,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 14,
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
  },
  resetSearchBtn: {
    backgroundColor: '#EEF2FF',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  resetSearchBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },

  /* CTA BANNER (No "free" mentions) */
  ctaBanner: {
    backgroundColor: '#0F172A',
    paddingVertical: 56,
    paddingHorizontal: 20,
  },
  ctaBannerMobile: {
    paddingVertical: 36,
    paddingHorizontal: 16,
  },
  ctaBannerInner: {
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
    textAlign: 'center',
  },
  ctaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    marginBottom: 16,
  },
  ctaBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34D399',
  },
  ctaTitle: {
    fontSize: 30,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
  },
  ctaTitleMobile: {
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 10,
  },
  ctaSubtitle: {
    fontSize: 15,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 24,
  },
  ctaSubtitleMobile: {
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#4F46E5',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 10,
  },
  ctaButtonMobile: {
    width: '100%',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  ctaButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* FOOTER (Exact same as Homepage) */
  footerInner: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 40,
    marginBottom: 48,
    width: '100%',
  },
  footerMainCol: {
    maxWidth: 360,
    flex: 1,
    minWidth: 260,
  },
  footerLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  footerLogoImageWrapper: {
    width: 32,
    height: 32,
    borderRadius: 6,
    overflow: 'hidden',
  },
  footerLogoImage: {
    width: 32,
    height: 32,
  },
  footerLogoText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  footerWhatWeDo: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 21,
    marginBottom: 20,
  },
  footerSocialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  footerSocialBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNavCol: {
    minWidth: 150,
  },
  footerNavHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#F8FAFC',
    textTransform: 'uppercase',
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
  footerNavLinkActive: {
    color: '#818CF8',
    fontWeight: '700',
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

  /* MODAL ARTICLE READER */
  modalRoot: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  modalBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalBackText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalNavActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  modalShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
  },
  modalShareText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalScrollView: {
    flex: 1,
  },
  modalContentContainer: {
    paddingBottom: 64,
  },
  articleHeader: {
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 20,
  },
  articleHeaderMobile: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 14,
  },
  articleTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 40,
    letterSpacing: -0.6,
    marginBottom: 20,
  },
  articleTitleMobile: {
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 14,
  },
  articleAuthorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
  },
  articleAuthorCardMobile: {
    flexWrap: 'wrap',
    gap: 8,
  },
  articleAuthorAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  articleAuthorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  articleAuthorRole: {
    fontSize: 12,
    color: '#64748B',
  },
  articleDateWrap: {
    alignItems: 'flex-end',
  },
  articleDateText: {
    fontSize: 12,
    color: '#64748B',
  },
  articleReadTimeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4F46E5',
    marginTop: 2,
  },
  articleHeroImage: {
    width: '100%',
    maxWidth: 960,
    height: 380,
    alignSelf: 'center',
    borderRadius: 14,
    marginVertical: 24,
  },
  articleHeroImageMobile: {
    height: 200,
    borderRadius: 10,
    marginVertical: 16,
  },
  articleBodyContainer: {
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  articleBodyContainerMobile: {
    paddingHorizontal: 16,
  },
  articleLeadParagraph: {
    fontSize: 18,
    fontWeight: '500',
    color: '#334155',
    lineHeight: 28,
    marginBottom: 28,
    fontStyle: 'italic',
  },
  articleLeadParagraphMobile: {
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 20,
  },
  articleSection: {
    marginBottom: 28,
  },
  articleHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 14,
    marginTop: 8,
  },
  articleHeadingMobile: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 10,
  },
  articleParagraph: {
    fontSize: 16,
    color: '#334155',
    lineHeight: 26,
    marginBottom: 16,
  },
  articleParagraphMobile: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 12,
  },
  articleQuoteBox: {
    borderLeftWidth: 4,
    borderLeftColor: '#4F46E5',
    paddingLeft: 18,
    paddingVertical: 8,
    marginVertical: 18,
    backgroundColor: '#F8FAFC',
    borderRadius: 4,
  },
  articleQuoteText: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#1E293B',
    lineHeight: 24,
  },
  takeawaysCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 20,
    marginVertical: 20,
  },
  takeawaysTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 12,
  },
  takeawayItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  takeawayText: {
    fontSize: 14,
    color: '#166534',
    lineHeight: 20,
    flex: 1,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
  },
  tagsLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  tagPillText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  articleFooterCta: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    textAlign: 'center',
    marginTop: 32,
  },
  articleFooterCtaTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1B4B',
    marginBottom: 8,
    textAlign: 'center',
  },
  articleFooterCtaSub: {
    fontSize: 14,
    color: '#4338CA',
    textAlign: 'center',
    marginBottom: 20,
  },
  articleFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#4F46E5',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 9,
  },
  articleFooterBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
