import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  useWindowDimensions,
  ActivityIndicator,
  Linking,
} from 'react-native';
import Head from 'expo-router/head';
import { Link, useRouter, useLocalSearchParams, Stack } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Share2,
  CheckCircle2,
  BookOpen,
  ChevronRight,
  Sparkles,
} from 'lucide-react-native';
import {
  BLOG_POSTS,
  BlogPost,
  getBlogPostBySlug,
  getPersistedBlogBySlug,
  getPersistedBlogs,
} from '@/constants/blogs';
import { WebHeader } from '@/components/web/WebHeader';
import { WebFooter } from '@/components/web/WebFooter';
import UserAvatar from '@/components/UserAvatar';
import { BlogAuthorModal, BlogAuthorInfo } from '@/components/web/BlogAuthorModal';

export default function BlogPostDetailScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { width: rawWidth } = useWindowDimensions();
  const width = rawWidth > 0 ? rawWidth : 1280;

  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;

  const [post, setPost] = useState<BlogPost | null>(() => {
    if (!slug) return null;
    return getBlogPostBySlug(slug) || null;
  });
  const [allBlogs, setAllBlogs] = useState<BlogPost[]>(BLOG_POSTS);
  const [loading, setLoading] = useState<boolean>(!post);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [selectedAuthor, setSelectedAuthor] = useState<BlogAuthorInfo | null>(null);

  // Fetch article (supporting both pre-seeded and admin-persisted articles)
  useEffect(() => {
    let isMounted = true;
    if (!slug) {
      setLoading(false);
      return;
    }

    const loadArticle = async () => {
      try {
        const found = await getPersistedBlogBySlug(slug);
        const allList = await getPersistedBlogs();
        if (isMounted) {
          if (found) setPost(found);
          if (allList && allList.length > 0) setAllBlogs(allList);
        }
      } catch (err) {
        console.warn('[BlogPost] Failed loading blog:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadArticle();

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const handleShare = () => {
    if (typeof window !== 'undefined' && window.navigator && window.navigator.clipboard) {
      const shareUrl = `https://leteski.com/blogs/${post?.slug || slug}`;
      window.navigator.clipboard.writeText(shareUrl).then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      });
    }
  };

  // Related articles (same category or top trending, excluding current)
  const relatedArticles = useMemo(() => {
    if (!post) return [];
    return allBlogs
      .filter((b) => b.slug !== post.slug && b.id !== post.id)
      .slice(0, 3);
  }, [allBlogs, post]);

  const schemaJsonString = useMemo(() => {
    if (!post) return '';
    const pageUrl = `https://leteski.com/blogs/${post.slug}`;
    const metaDesc = post.seoDescription?.trim() || post.excerpt;
    const defaultBlogJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': pageUrl,
      },
      headline: post.title,
      description: metaDesc,
      image: post.coverImage,
      datePublished: '2026-11-20',
      dateModified: '2026-11-22',
      author: {
        '@type': 'Person',
        name: post.author.name,
        jobTitle: post.author.role,
        image: post.author.avatar,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Leteski',
        url: 'https://leteski.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://leteski.com/logo-web.webp',
        },
      },
    };
    if (post.seoSchema?.trim()) {
      try {
        const parsed = JSON.parse(post.seoSchema.trim());
        return JSON.stringify(parsed);
      } catch {
        return post.seoSchema.trim();
      }
    }
    return JSON.stringify(defaultBlogJsonLd);
  }, [post]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !schemaJsonString) return;
    const existingScripts = document.head.querySelectorAll('script[type="application/ld+json"]');
    existingScripts.forEach((el) => el.remove());

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-blog-schema', 'true');
    script.textContent = schemaJsonString;
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [schemaJsonString]);

  // Ensure document.title & meta description update immediately on web when async blog loads
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !post) return;
    const title = post.seoTitle?.trim() || `${post.title} — Leteski Blog & Guides`;
    const desc = post.seoDescription?.trim() || post.excerpt || '';
    document.title = title;
    const descMeta = document.head.querySelector('meta[name="description"]');
    if (descMeta && desc) {
      descMeta.setAttribute('content', desc);
    }
  }, [post]);

  // Handle inline links (internal routes & external backlinks)
  const handleInlineLinkPress = (href: string) => {
    const clean = String(href || '').trim();
    if (!clean) return;
    if (clean.startsWith('/')) {
      router.push(clean as any);
      return;
    }
    if (clean.startsWith('https://leteski.com/') || clean.startsWith('http://leteski.com/')) {
      const pathOnly = clean.replace(/^https?:\/\/leteski\.com/, '') || '/';
      router.push(pathOnly as any);
      return;
    }
    const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(normalized, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(normalized).catch(() => {});
    }
  };

  // Inline rich-text renderer supporting [label](url) links, **bold**, and *light* spans
  const renderFormattedText = (raw: string, baseStyle: any) => {
    const tokens = raw.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <Text style={baseStyle}>
        {tokens.map((token, i) => {
          const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
          if (linkMatch) {
            const [, label, href] = linkMatch;
            return (
              <Text
                key={i}
                style={{ color: '#4F46E5', fontWeight: '600', textDecorationLine: 'underline' }}
                onPress={() => handleInlineLinkPress(href)}
                accessibilityRole="link"
              >
                {label}
              </Text>
            );
          }
          if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            return (
              <Text key={i} style={{ fontWeight: '700', color: '#0F172A' }}>
                {token.slice(2, -2)}
              </Text>
            );
          }
          if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            return (
              <Text key={i} style={{ fontWeight: '300', color: '#64748B', fontStyle: 'italic' }}>
                {token.slice(1, -1)}
              </Text>
            );
          }
          return <React.Fragment key={i}>{token}</React.Fragment>;
        })}
      </Text>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Loading guide...</Text>
      </View>
    );
  }

  if (!post) {
    return (
      <View style={styles.pageRoot}>
        <Stack.Screen options={{ headerShown: false }} />
        <WebHeader activeRoute="/blogs" />
        <View style={styles.notFoundContainer}>
          <BookOpen size={48} color="#94A3B8" />
          <Text style={styles.notFoundTitle}>Article Not Found</Text>
          <Text style={styles.notFoundSubtitle}>
            The guide or article you're looking for doesn't exist or may have been moved.
          </Text>
          <Link href="/blogs" asChild>
            <TouchableOpacity
              style={styles.backToBlogsBtn}
              activeOpacity={0.88}
              accessibilityRole="link"
            >
              <ArrowLeft size={16} color="#FFFFFF" />
              <Text style={styles.backToBlogsBtnText}>Back to All Articles</Text>
            </TouchableOpacity>
          </Link>
        </View>
        <WebFooter />
      </View>
    );
  }

  const pageUrl = `https://leteski.com/blogs/${post.slug}`;
  const metaTitle = post.seoTitle?.trim() || `${post.title} — Leteski Blog & Guides`;
  const metaDescription = post.seoDescription?.trim() || post.excerpt;
  const metaKeywords = post.seoKeywords?.trim() || post.tags.join(', ');

  return (
    <>
      <Head>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="keywords" content={metaKeywords} />
        <link rel="canonical" href={pageUrl} />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:image" content={post.coverImage} />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:type" content="article" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={metaTitle} />
        <meta name="twitter:description" content={metaDescription} />
        <meta name="twitter:image" content={post.coverImage} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: schemaJsonString }}
        />
      </Head>

      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.pageRoot}>
        {/* TOP HEADER */}
        <WebHeader activeRoute="/blogs" />

        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* BREADCRUMB & BACK ROW */}
          <View style={styles.topNavWrap}>
            <View style={styles.topNavInner}>
              <Link href="/blogs" asChild>
                <TouchableOpacity
                  style={styles.backBtn}
                  activeOpacity={0.8}
                  accessibilityRole="link"
                >
                  <ArrowLeft size={16} color="#6366F1" />
                  <Text style={styles.backBtnText}>All Articles</Text>
                </TouchableOpacity>
              </Link>

              <View style={styles.breadcrumbWrap}>
                <Link href="/" asChild>
                  <TouchableOpacity accessibilityRole="link">
                    <Text style={styles.breadcrumbLink}>Home</Text>
                  </TouchableOpacity>
                </Link>
                <ChevronRight size={13} color="#94A3B8" />
                <Link href="/blogs" asChild>
                  <TouchableOpacity accessibilityRole="link">
                    <Text style={styles.breadcrumbLink}>Blogs</Text>
                  </TouchableOpacity>
                </Link>
                <ChevronRight size={13} color="#94A3B8" />
                <Text style={styles.breadcrumbCurrent} numberOfLines={1}>
                  {post.category}
                </Text>
              </View>
            </View>
          </View>

          {/* ARTICLE WRAPPER */}
          <View style={styles.articleOuter}>
            {/* Header info */}
            <View style={[styles.articleHeader, isMobile && styles.articleHeaderMobile]}>
              <View style={styles.badgeAndMetaRow}>
                <View
                  style={[
                    styles.categoryBadge,
                    { backgroundColor: '#EEF2FF', alignSelf: 'flex-start' },
                  ]}
                >
                  <Text style={[styles.categoryBadgeText, { color: post.categoryColor }]}>
                    {post.category}
                  </Text>
                </View>

                <View style={styles.metaTimeWrap}>
                  <Clock size={13} color="#64748B" />
                  <Text style={styles.metaTimeText}>{post.readTime}</Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.metaTimeText}>{post.publishedAt}</Text>
                </View>
              </View>

              <Text style={[styles.articleTitle, isMobile && styles.articleTitleMobile]}>
                {post.title}
              </Text>

              {/* Author & Share Row */}
              <View style={[styles.authorShareRow, isMobile && styles.authorShareRowMobile]}>
                <TouchableOpacity
                  style={styles.authorInfoWrap}
                  activeOpacity={0.75}
                  onPress={() => setSelectedAuthor(post.author)}
                  accessibilityRole="button"
                  accessibilityLabel={`View profile of ${post.author.name}`}
                >
                  <UserAvatar
                    uri={post.author.avatar}
                    style={styles.authorAvatar}
                    resizeMode="cover"
                  />
                  <View>
                    <Text style={styles.authorName}>{post.author.name}</Text>
                    <Text style={styles.authorRole}>{post.author.role}</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.shareBtn}
                  onPress={handleShare}
                  activeOpacity={0.85}
                >
                  <Share2 size={15} color="#4F46E5" />
                  <Text style={styles.shareBtnText}>
                    {copySuccess ? 'Link Copied!' : 'Share Guide'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Hero Cover Image */}
            <Image
              source={typeof post.coverImage === 'string' ? { uri: post.coverImage } : post.coverImage}
              style={[styles.articleHeroImage, isMobile && styles.articleHeroImageMobile]}
              resizeMode="cover"
              accessibilityLabel={post.coverImageAlt || post.title}
              {...(Platform.OS === 'web' ? { alt: post.coverImageAlt || post.title } : {})}
            />

            {/* Article Content Body */}
            <View style={[styles.articleBodyContainer, isMobile && styles.articleBodyContainerMobile]}>
              <Text style={[styles.articleLeadParagraph, isMobile && styles.articleLeadParagraphMobile]}>
                {post.excerpt}
              </Text>

              {post.content.map((sec, idx) => (
                <View key={idx} style={styles.articleSection}>
                  {sec.heading && (
                    <Text style={[styles.articleHeading, isMobile && styles.articleHeadingMobile]}>
                      {sec.heading}
                    </Text>
                  )}

                  {sec.subheading && (
                    <Text style={[styles.articleSubheading, isMobile && styles.articleSubheadingMobile]}>
                      {sec.subheading}
                    </Text>
                  )}

                  {sec.image ? (
                    <View style={styles.articleSectionImageWrap}>
                      <Image
                        source={{ uri: sec.image }}
                        style={[styles.articleSectionImage, isMobile && styles.articleSectionImageMobile]}
                        resizeMode="cover"
                      />
                      {sec.imageCaption ? (
                        <Text style={styles.articleSectionImageCaption}>{sec.imageCaption}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  {sec.paragraphs.map((p, pIdx) => (
                    <View key={pIdx} style={{ marginBottom: 18 }}>
                      {renderFormattedText(p, [styles.articleParagraph, { marginBottom: 0 }, isMobile && styles.articleParagraphMobile])}
                    </View>
                  ))}

                  {sec.quote && (
                    <View style={styles.articleQuoteBox}>
                      {renderFormattedText(`“${sec.quote}”`, styles.articleQuoteText)}
                    </View>
                  )}

                  {sec.keyTakeaways && sec.keyTakeaways.length > 0 && (
                    <View style={styles.takeawaysCard}>
                      <Text style={styles.takeawaysTitle}>{sec.keyPointsTitle || 'Key Takeaways'}</Text>
                      {sec.keyTakeaways.map((item, tIdx) => (
                        <View key={tIdx} style={styles.takeawayItem}>
                          <CheckCircle2 size={16} color="#10B981" style={{ marginTop: 2 }} />
                          <View style={{ flex: 1 }}>
                            {renderFormattedText(item, styles.takeawayText)}
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))}

              {/* Tags Container */}
              <View style={styles.tagsContainer}>
                <Text style={styles.tagsLabel}>Tags:</Text>
                {post.tags.map((tag) => (
                  <View key={tag} style={styles.tagPill}>
                    <Text style={styles.tagPillText}>#{tag}</Text>
                  </View>
                ))}
              </View>

              {/* In-Article CTA Banner */}
              <View style={styles.articleFooterCta}>
                <View style={styles.ctaBadgeSmall}>
                  <Sparkles size={13} color="#818CF8" />
                  <Text style={styles.ctaBadgeSmallText}>Action Step</Text>
                </View>
                <Text style={styles.articleFooterCtaTitle}>Put this guide into practice on Leteski</Text>
                <Text style={styles.articleFooterCtaSub}>
                  Connect with peer learners or teach a live class to earn credits today.
                </Text>
                <Link href="/login" asChild>
                  <TouchableOpacity
                    style={styles.articleFooterBtn}
                    activeOpacity={0.88}
                    accessibilityRole="link"
                  >
                    <Text style={styles.articleFooterBtnText}>Start Swapping Now</Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </Link>
              </View>
            </View>
          </View>

          {/* RELATED ARTICLES SECTION */}
          {relatedArticles.length > 0 && (
            <View style={styles.relatedSection}>
              <View style={styles.relatedSectionInner}>
                <View style={styles.relatedHeader}>
                  <BookOpen size={20} color="#6366F1" />
                  <Text style={styles.relatedHeaderTitle}>More Guides You Might Like</Text>
                </View>

                <View
                  style={[
                    styles.relatedGrid,
                    isDesktop
                      ? styles.relatedGrid3Col
                      : isTablet
                      ? styles.relatedGrid2Col
                      : styles.relatedGrid1Col,
                  ]}
                >
                  {relatedArticles.map((item) => (
                    <Link key={item.id} href={`/blogs/${item.slug}` as any} asChild>
                      <TouchableOpacity
                        style={styles.relatedCard}
                        activeOpacity={0.9}
                        accessibilityRole="link"
                      >
                      <Image
                        source={{ uri: item.coverImage }}
                        style={styles.relatedCardImage}
                        resizeMode="cover"
                      />
                      <View style={styles.relatedCardBody}>
                        <View style={styles.relatedMetaRow}>
                          <View
                            style={[
                              styles.categoryBadge,
                              { backgroundColor: '#EEF2FF', paddingVertical: 2, paddingHorizontal: 8 },
                            ]}
                          >
                            <Text style={[styles.categoryBadgeText, { color: item.categoryColor, fontSize: 10 }]}>
                              {item.category}
                            </Text>
                          </View>
                          <Text style={styles.relatedCardTime}>{item.readTime}</Text>
                        </View>
                        <Text style={styles.relatedCardTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <View style={styles.relatedReadLink}>
                          <Text style={styles.relatedReadLinkText}>Read Guide</Text>
                          <ArrowRight size={13} color="#6366F1" />
                        </View>
                      </View>
                      </TouchableOpacity>
                    </Link>
                  ))}
                </View>
              </View>
            </View>
          )}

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
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 0,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    minHeight: 400,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  notFoundContainer: {
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
    textAlign: 'center',
    paddingVertical: 96,
    paddingHorizontal: 20,
  },
  notFoundTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 16,
    marginBottom: 8,
  },
  notFoundSubtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  backToBlogsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  backToBlogsBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  topNavWrap: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  topNavInner: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#EEF2FF',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  breadcrumbWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breadcrumbLink: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  breadcrumbCurrent: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
    maxWidth: 160,
  },
  articleOuter: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    paddingTop: 36,
    paddingBottom: 48,
    paddingHorizontal: 20,
  },
  articleHeader: {
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
    marginBottom: 20,
  },
  articleHeaderMobile: {
    marginBottom: 16,
  },
  badgeAndMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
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
    gap: 6,
  },
  metaTimeText: {
    fontSize: 12,
    color: '#64748B',
  },
  metaDot: {
    color: '#94A3B8',
  },
  articleTitle: {
    fontSize: 36,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 44,
    letterSpacing: -0.8,
    marginBottom: 22,
  },
  articleTitleMobile: {
    fontSize: 24,
    lineHeight: 32,
    marginBottom: 16,
  },
  authorShareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
    flexWrap: 'wrap',
    gap: 12,
  },
  authorShareRowMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  authorInfoWrap: {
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
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  authorRole: {
    fontSize: 12,
    color: '#64748B',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
  },
  shareBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  articleHeroImage: {
    width: '100%',
    maxWidth: 960,
    height: 420,
    alignSelf: 'center',
    borderRadius: 16,
    marginVertical: 24,
  },
  articleHeroImageMobile: {
    height: 220,
    borderRadius: 12,
    marginVertical: 16,
  },
  articleBodyContainer: {
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
    paddingTop: 8,
  },
  articleBodyContainerMobile: {
    paddingTop: 4,
  },
  articleLeadParagraph: {
    fontSize: 19,
    fontWeight: '500',
    color: '#334155',
    lineHeight: 30,
    marginBottom: 32,
    fontStyle: 'italic',
  },
  articleLeadParagraphMobile: {
    fontSize: 16,
    lineHeight: 25,
    marginBottom: 24,
  },
  articleSection: {
    marginBottom: 32,
  },
  articleHeading: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 16,
    marginTop: 12,
    lineHeight: 32,
  },
  articleHeadingMobile: {
    fontSize: 19,
    lineHeight: 26,
    marginBottom: 12,
  },
  articleParagraph: {
    fontSize: 16.5,
    color: '#334155',
    lineHeight: 28,
    marginBottom: 18,
  },
  articleParagraphMobile: {
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 14,
  },
  articleQuoteBox: {
    borderLeftWidth: 4,
    borderLeftColor: '#4F46E5',
    paddingLeft: 20,
    paddingVertical: 12,
    marginVertical: 22,
    backgroundColor: '#F8FAFC',
    borderRadius: 4,
  },
  articleSubheading: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 26,
  },
  articleSubheadingMobile: {
    fontSize: 16.5,
    lineHeight: 24,
  },
  articleSectionImageWrap: {
    marginTop: 4,
    marginBottom: 20,
  },
  articleSectionImage: {
    width: '100%',
    height: 320,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
  },
  articleSectionImageMobile: {
    height: 200,
    borderRadius: 10,
  },
  articleSectionImageCaption: {
    fontSize: 12.5,
    color: '#64748B',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 8,
  },
  articleQuoteText: {
    fontSize: 17,
    fontStyle: 'italic',
    color: '#1E293B',
    lineHeight: 26,
  },
  takeawaysCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 22,
    marginVertical: 22,
  },
  takeawaysTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 14,
  },
  takeawayItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  takeawayText: {
    fontSize: 14.5,
    color: '#166534',
    lineHeight: 22,
    flex: 1,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  tagsLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
    marginRight: 4,
  },
  tagPill: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  tagPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  articleFooterCta: {
    marginTop: 48,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    textAlign: 'center',
  },
  ctaBadgeSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E293B',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  ctaBadgeSmallText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#818CF8',
    textTransform: 'uppercase',
  },
  articleFooterCtaTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 28,
  },
  articleFooterCtaSub: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 20,
    maxWidth: 480,
    lineHeight: 22,
  },
  articleFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6366F1',
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 10,
    shadowColor: '#6366F1',
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  articleFooterBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  relatedSection: {
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 64,
    paddingHorizontal: 20,
  },
  relatedSectionInner: {
    maxWidth: 1080,
    width: '100%',
    alignSelf: 'center',
  },
  relatedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 28,
  },
  relatedHeaderTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  relatedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  relatedGrid3Col: {
    justifyContent: 'flex-start',
  },
  relatedGrid2Col: {
    justifyContent: 'flex-start',
  },
  relatedGrid1Col: {
    flexDirection: 'column',
  },
  relatedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    width: Platform.OS === 'web' ? ('calc(33.333% - 14px)' as any) : '100%',
    minWidth: 260,
  },
  relatedCardImage: {
    width: '100%',
    height: 150,
  },
  relatedCardBody: {
    padding: 16,
  },
  relatedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  relatedCardTime: {
    fontSize: 11,
    color: '#64748B',
  },
  relatedCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 20,
    marginBottom: 12,
  },
  relatedReadLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  relatedReadLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
  },
});
