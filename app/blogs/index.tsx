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
  useWindowDimensions,
} from 'react-native';
import Head from 'expo-router/head';
import { Link, useRouter } from 'expo-router';
import {
  Search,
  BookOpen,
  Clock,
  ArrowRight,
  Sparkles,
  Tag,
} from 'lucide-react-native';
import { BLOG_POSTS, BLOG_CATEGORIES, BlogPost, getPersistedBlogs } from '@/constants/blogs';
import { WebHeader } from '@/components/web/WebHeader';
import UserAvatar from '@/components/UserAvatar';
import { WebFooter } from '@/components/web/WebFooter';
import { BlogAuthorModal, BlogAuthorInfo } from '@/components/web/BlogAuthorModal';

const WebH1 = ({ style, children, ...props }: any) => (
  <Text
    style={style}
    accessibilityRole="header"
    {...(Platform.OS === 'web' ? { role: 'heading', 'aria-level': 1 } : {})}
    {...props}
  >
    {children}
  </Text>
);

const WebH2 = ({ style, children, ...props }: any) => (
  <Text
    style={style}
    accessibilityRole="header"
    {...(Platform.OS === 'web' ? { role: 'heading', 'aria-level': 2 } : {})}
    {...props}
  >
    {children}
  </Text>
);

export default function BlogsPage() {
  const router = useRouter();
  const { width: rawWidth } = useWindowDimensions();
  const width = rawWidth > 0 ? rawWidth : 1280;

  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;

  const [blogList, setBlogList] = useState<BlogPost[]>(BLOG_POSTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedAuthor, setSelectedAuthor] = useState<BlogAuthorInfo | null>(null);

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

  const handleOpenBlog = (post: BlogPost) => {
    router.push(`/blogs/${post.slug}` as any);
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

  const jsonLdSchema = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Leteski Blogs – Learn, Teach & Exchange Skills',
    url: 'https://leteski.com/blogs',
    description:
      'Explore the Leteski blog for insights, tips, and guides on technology, creative arts, languages, and personal growth. Learn new skills and share your knowledge.',
    publisher: {
      '@type': 'Organization',
      name: 'Leteski',
      logo: {
        '@type': 'ImageObject',
        url: 'https://leteski.com/icon.png',
      },
    },
    blogPost: blogList.map((post) => ({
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
      url: `https://leteski.com/blogs/${post.slug}`,
    })),
  };

  return (
    <>
      <Head>
        <title>Leteski Blogs – Learn Skills, Tips &amp; Guides</title>
        <meta
          name="description"
          content="Explore Leteski Blogs for helpful guides, tips, and insights on learning new skills, teaching, skill exchange, personal growth, and discovering new opportunities."
        />
        <meta name="keywords" content="skill swap blog, peer learning guides, live online teaching, credit economy, skill exchange education tutorials" />
        <link rel="canonical" href="https://leteski.com/blogs" />
        <meta property="og:title" content="Leteski Blogs – Learn Skills, Tips &amp; Guides" />
        <meta
          property="og:description"
          content="Explore Leteski Blogs for helpful guides, tips, and insights on learning new skills, teaching, skill exchange, personal growth, and discovering new opportunities."
        />
        <meta property="og:image" content="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?fit=crop&w=1200&h=630&q=85&auto=format" />
        <meta property="og:url" content="https://leteski.com/blogs" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Leteski Blog &amp; Guides" />
        <meta name="twitter:description" content="Master skill swapping and teaching on Leteski." />
        <meta name="twitter:image" content="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?fit=crop&w=1200&h=630&q=85&auto=format" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }} />
      </Head>

      <View style={styles.pageRoot}>
        {/* TOP ANNOUNCEMENT BANNER */}
        <View style={styles.topAnnouncement}>
          <View style={styles.announcementInner}>
            <Text style={styles.announcementText}>
              Welcome to <Text style={styles.boldText}>Leteski</Text> — Trade your skills, grow together, 100% peer-to-peer!
            </Text>
            <Link href="/login" asChild>
              <TouchableOpacity style={styles.announcementLink} accessibilityRole="link">
                <Text style={styles.announcementLinkText}>Join Platform →</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>

        {/* HEADER / NAVIGATION */}
        <WebHeader activeRoute="/blogs" />

        {/* MAIN SCROLLABLE CONTENT */}
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
          {/* HERO SECTION */}
          <View style={styles.heroSection}>
            <View style={styles.heroBadge}>
              <Sparkles size={14} color="#6366F1" />
              <Text style={styles.heroBadgeText}>Leteski Knowledge Hub</Text>
            </View>
            <WebH1 style={[styles.heroTitle, isMobile && styles.heroTitleMobile]}>Stories, Guides &amp; Insights for Skill Swappers</WebH1>
            <Text style={[styles.heroSubtitle, isMobile && styles.heroSubtitleMobile]}>
              Learn how to exchange your skills, teach live classes, maximize your credit balance, and grow your personal economy without spending a rupee.
            </Text>

            {/* SEARCH BAR */}
            <View style={styles.searchBarContainer}>
              <View style={styles.searchBarWrap}>
                <Search size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search articles, guides, topics or authors..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  returnKeyType="search"
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                    <Text style={styles.clearSearchText}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* CATEGORIES PILLS BAR */}
            <View style={styles.categoryPillsContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryPillsScroll}>
                {BLOG_CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                      onPress={() => setSelectedCategory(cat)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          {/* FEATURED POST BANNER */}
          {featuredPost && selectedCategory === 'All' && !searchQuery.trim() && (
            <View style={styles.featuredSection}>
              <View style={styles.featuredSectionHeader}>
                <Sparkles size={16} color="#6366F1" />
                <WebH2 style={styles.featuredSectionTitle}>Editor's Pick</WebH2>
              </View>

              <View style={StyleSheet.flatten([styles.featuredCard, isMobile && styles.featuredCardMobile])}>
                <Link href={`/blogs/${featuredPost.slug}` as any} asChild>
                  <TouchableOpacity
                    style={StyleSheet.flatten([styles.featuredImage, isMobile && styles.featuredImageMobile])}
                    activeOpacity={0.92}
                    accessibilityRole="link"
                  >
                    <Image
                      source={{ uri: featuredPost.coverImage }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                </Link>

                <View style={[styles.featuredContent, isMobile && styles.featuredContentMobile]}>
                  <Link href={`/blogs/${featuredPost.slug}` as any} asChild>
                    <TouchableOpacity activeOpacity={0.9} accessibilityRole="link">
                      <View style={styles.featuredMetaRow}>
                        <View style={[styles.categoryBadge, { backgroundColor: '#EEF2FF' }]}>
                          <Text style={[styles.categoryBadgeText, { color: featuredPost.categoryColor }]}>
                            {featuredPost.category}
                          </Text>
                        </View>
                        <View style={styles.metaTimeWrap}>
                          <Clock size={13} color="#64748B" />
                          <Text style={styles.metaTimeText}>{featuredPost.readTime}</Text>
                        </View>
                      </View>

                      <Text style={[styles.featuredTitle, isMobile && styles.featuredTitleMobile]}>{featuredPost.title}</Text>
                      <Text style={[styles.featuredExcerpt, isMobile && styles.featuredExcerptMobile]}>{featuredPost.excerpt}</Text>
                    </TouchableOpacity>
                  </Link>

                  <View style={styles.featuredAuthorRow}>
                    <TouchableOpacity
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
                      activeOpacity={0.75}
                      onPress={() => setSelectedAuthor(featuredPost.author)}
                      accessibilityRole="button"
                      accessibilityLabel={`View profile of ${featuredPost.author.name}`}
                    >
                      <UserAvatar uri={featuredPost.author.avatar} style={styles.authorAvatar} resizeMode="cover" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.authorName}>{featuredPost.author.name}</Text>
                        <Text style={styles.authorRole}>{featuredPost.author.role}</Text>
                      </View>
                    </TouchableOpacity>
                    <Link href={`/blogs/${featuredPost.slug}` as any} asChild>
                      <TouchableOpacity style={styles.readMoreBtn} activeOpacity={0.85} accessibilityRole="link">
                        <Text style={styles.readMoreBtnText}>Read Article</Text>
                        <ArrowRight size={14} color="#6366F1" />
                      </TouchableOpacity>
                    </Link>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* ARTICLES GRID SECTION */}
          <View style={styles.articlesSection}>
            <View style={styles.articlesSectionHeader}>
              <View>
                <WebH2 style={styles.articlesSectionTitle}>
                  {selectedCategory === 'All' ? 'Latest Guides & Articles' : `${selectedCategory} Articles`}
                </WebH2>
                <Text style={styles.articlesSectionCount}>
                  Showing {filteredPosts.length} {filteredPosts.length === 1 ? 'article' : 'articles'}
                </Text>
              </View>
            </View>

            {filteredPosts.length === 0 ? (
              <View style={styles.emptyState}>
                <BookOpen size={48} color="#94A3B8" />
                <Text style={styles.emptyStateTitle}>No guides found</Text>
                <Text style={styles.emptyStateText}>
                  We couldn't find any articles matching "{searchQuery}". Try searching for something else or clearing filters.
                </Text>
                <TouchableOpacity
                  style={styles.emptyStateResetBtn}
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                >
                  <Text style={styles.emptyStateResetText}>Reset Search Filters</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={[styles.blogGrid, isDesktop ? styles.blogGrid3Col : isTablet ? styles.blogGrid2Col : styles.blogGrid1Col]}>
                {filteredPosts.map((post) => (
                  <View key={post.id} style={styles.blogCard}>
                    <Link href={`/blogs/${post.slug}` as any} asChild>
                      <TouchableOpacity activeOpacity={0.9} accessibilityRole="link">
                        <View style={styles.blogCardImageWrap}>
                          <Image source={{ uri: post.coverImage }} style={styles.blogCardImage} resizeMode="cover" />
                          <View style={[styles.cardBadge, { backgroundColor: '#FFFFFF' }]}>
                            <Text style={[styles.cardBadgeText, { color: post.categoryColor }]}>
                              {post.category}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    </Link>

                    <View style={styles.blogCardBody}>
                      <Link href={`/blogs/${post.slug}` as any} asChild>
                        <TouchableOpacity activeOpacity={0.9} accessibilityRole="link">
                          <View style={styles.blogCardMeta}>
                            <Clock size={12} color="#64748B" />
                            <Text style={styles.blogCardMetaText}>{post.readTime}</Text>
                            <Text style={styles.blogCardMetaDot}>•</Text>
                            <Text style={styles.blogCardMetaText}>{post.publishedAt}</Text>
                          </View>

                          <Text style={styles.blogCardTitle} numberOfLines={2}>
                            {post.title}
                          </Text>

                          <Text style={styles.blogCardExcerpt} numberOfLines={3}>
                            {post.excerpt}
                          </Text>
                        </TouchableOpacity>
                      </Link>

                      <View style={styles.blogCardFooter}>
                        <TouchableOpacity
                          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 80 }}
                          activeOpacity={0.75}
                          onPress={() => setSelectedAuthor(post.author)}
                          accessibilityRole="button"
                          accessibilityLabel={`View profile of ${post.author.name}`}
                        >
                          <UserAvatar uri={post.author.avatar} style={styles.cardAuthorAvatar} resizeMode="cover" />
                          <View style={{ flex: 1, minWidth: 80 }}>
                            <Text style={styles.cardAuthorName} numberOfLines={1}>
                              {post.author.name}
                            </Text>
                            <Text style={styles.cardAuthorRole} numberOfLines={1}>
                              {post.author.role}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        <Link href={`/blogs/${post.slug}` as any} asChild>
                          <TouchableOpacity style={styles.cardArrowLink} activeOpacity={0.8} accessibilityRole="link">
                            <ArrowRight size={16} color="#6366F1" />
                          </TouchableOpacity>
                        </Link>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* CTA STRIP (No "free" mentions) */}
          <View style={styles.ctaBannerSection}>
            <View style={styles.ctaBannerInner}>
              <View style={styles.ctaBannerContent}>
                <View style={styles.ctaBadge}>
                  <Tag size={13} color="#818CF8" />
                  <Text style={styles.ctaBadgeText}>Ready to apply your knowledge?</Text>
                </View>
                <WebH2 style={styles.ctaBannerTitle}>Start Trading Skills on Leteski Today</WebH2>
                <Text style={styles.ctaBannerText}>
                  Join thousands of learners, teachers, and professionals exchanging knowledge through 1-on-1 swaps and live group classes.
                </Text>
              </View>
              <Link href="/login" asChild>
                <TouchableOpacity style={styles.ctaBannerBtn} activeOpacity={0.88} accessibilityRole="link">
                  <Text style={styles.ctaBannerBtnText}>Get Started Now</Text>
                  <ArrowRight size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </Link>
            </View>
          </View>

          {/* FOOTER */}
          <WebFooter />
        </ScrollView>

        <BlogAuthorModal
          visible={!!selectedAuthor}
          author={selectedAuthor}
          onClose={() => setSelectedAuthor(null)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  pageRoot: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topAnnouncement: {
    backgroundColor: '#0F172A',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  announcementInner: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  announcementText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  boldText: {
    fontWeight: '700',
    color: '#F8FAFC',
  },
  announcementLink: {
    paddingHorizontal: 4,
  },
  announcementLinkText: {
    color: '#818CF8',
    fontWeight: '600',
    fontSize: 13,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 0,
  },
  heroSection: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
    textAlign: 'center',
    paddingTop: 56,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginBottom: 16,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 40,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: -0.8,
    lineHeight: 48,
    marginBottom: 16,
  },
  heroTitleMobile: {
    fontSize: 26,
    lineHeight: 34,
    marginBottom: 12,
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 680,
    marginBottom: 32,
  },
  heroSubtitleMobile: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 24,
  },
  searchBarContainer: {
    width: '100%',
    maxWidth: 640,
    marginBottom: 24,
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  clearSearchText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  categoryPillsContainer: {
    width: '100%',
    marginBottom: 16,
  },
  categoryPillsScroll: {
    paddingHorizontal: 8,
    gap: 8,
    alignItems: 'center',
  },
  categoryPill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  featuredSection: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 48,
  },
  featuredSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  featuredSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6366F1',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  featuredCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    flexDirection: 'row',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  featuredCardMobile: {
    flexDirection: 'column',
  },
  featuredImage: {
    width: '50%',
    height: 360,
  },
  featuredImageMobile: {
    width: '100%',
    height: 200,
  },
  featuredContent: {
    width: '50%',
    padding: 32,
    justifyContent: 'center',
  },
  featuredContentMobile: {
    width: '100%',
    padding: 20,
  },
  featuredMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  categoryBadge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaTimeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaTimeText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  featuredTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 32,
    marginBottom: 12,
  },
  featuredTitleMobile: {
    fontSize: 18,
    lineHeight: 25,
  },
  featuredExcerpt: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 22,
    marginBottom: 24,
  },
  featuredExcerptMobile: {
    marginBottom: 16,
  },
  featuredAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  authorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
  },
  readMoreBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
  },
  articlesSection: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 56,
  },
  articlesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  articlesSectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  articlesSectionCount: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  blogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 24,
  },
  blogGrid3Col: {
    justifyContent: 'flex-start',
  },
  blogGrid2Col: {
    justifyContent: 'flex-start',
  },
  blogGrid1Col: {
    flexDirection: 'column',
  },
  blogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    width: Platform.OS === 'web' ? 'calc(33.333% - 16px)' as any : '100%',
    minWidth: 280,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  blogCardImageWrap: {
    position: 'relative',
    height: 190,
  },
  blogCardImage: {
    width: '100%',
    height: '100%',
  },
  cardBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  cardBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  blogCardBody: {
    padding: 20,
    flex: 1,
    justifyContent: 'space-between',
  },
  blogCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  blogCardMetaText: {
    fontSize: 12,
    color: '#64748B',
  },
  blogCardMetaDot: {
    color: '#94A3B8',
  },
  blogCardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 24,
    marginBottom: 8,
  },
  blogCardExcerpt: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 20,
    marginBottom: 16,
  },
  blogCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cardAuthorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  cardAuthorName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardAuthorRole: {
    fontSize: 11,
    color: '#64748B',
  },
  cardArrowLink: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 20,
    textAlign: 'center',
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#64748B',
    maxWidth: 440,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  emptyStateResetBtn: {
    backgroundColor: '#6366F1',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  emptyStateResetText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  ctaBannerSection: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 64,
  },
  ctaBannerInner: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 24,
  },
  ctaBannerContent: {
    flex: 1,
    minWidth: 280,
  },
  ctaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  ctaBadgeText: {
    color: '#818CF8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  ctaBannerTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#F8FAFC',
    lineHeight: 34,
    marginBottom: 10,
  },
  ctaBannerText: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 22,
  },
  ctaBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6366F1',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    shadowColor: '#6366F1',
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  ctaBannerBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
