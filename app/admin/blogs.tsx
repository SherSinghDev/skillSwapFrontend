import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  Switch,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import {
  ArrowLeft,
  Plus,
  Search,
  BookOpen,
  Edit3,
  Trash2,
  Star,
  Clock,
  User,
  X,
  Check,
  ExternalLink,
  Tag,
  Sparkles,
  Layers,
  CheckCircle2,
  Image as ImageIcon,
  LogOut,
  Shield,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import UserAvatar from '@/components/UserAvatar';
import { useAlert } from '@/providers/alert';
import { useAdmin } from '@/providers/admin';
import {
  BlogPost,
  BLOG_CATEGORIES,
  BLOG_POSTS,
  getPersistedBlogs,
  savePersistedBlogs,
} from '@/constants/blogs';

const CATEGORY_COLORS: Record<string, string> = {
  'Skill Exchange': '#6366F1',
  'Teaching Tips': '#8B5CF6',
  'Tech & Coding': '#059669',
  'Career Growth': '#D97706',
  'Languages': '#2563EB',
  'Platform Guides': '#4F46E5',
};

const COVER_PRESETS = [
  { label: 'Coding / Tech', url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?fit=crop&w=800&h=450&q=80&auto=format' },
  { label: 'Skill Swap / Team', url: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?fit=crop&w=800&h=450&q=80&auto=format' },
  { label: 'Teaching / Live Class', url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?fit=crop&w=800&h=450&q=80&auto=format' },
  { label: 'Design / Creative', url: 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?fit=crop&w=800&h=450&q=80&auto=format' },
  { label: 'Languages / Growth', url: 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?fit=crop&w=800&h=450&q=80&auto=format' },
  { label: 'Business / Finance', url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?fit=crop&w=800&h=450&q=80&auto=format' },
];

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?fit=crop&w=150&h=150&q=80&auto=format';

export default function AdminBlogsPage() {
  const router = useRouter();
  const { showAlert } = useAlert();
  const { isAdminAuthenticated, adminRole, adminLogout } = useAdmin();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  // Protect route
  useEffect(() => {
    if (!isAdminAuthenticated) {
      router.replace('/admin/login' as any);
    }
  }, [isAdminAuthenticated, router]);

  const handleLogout = useCallback(() => {
    showAlert('Confirm Logout', 'Are you sure you want to log out of Blogs Management?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await adminLogout();
          router.replace('/admin/login' as any);
        },
      },
    ]);
  }, [adminLogout, router, showAlert]);

  const [blogs, setBlogs] = useState<BlogPost[]>(BLOG_POSTS);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [onlyFeatured, setOnlyFeatured] = useState(false);

  // Modal / Form state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form Fields
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formExcerpt, setFormExcerpt] = useState('');
  const [formCategory, setFormCategory] = useState<BlogPost['category']>('Skill Exchange');
  const [formCoverImage, setFormCoverImage] = useState(COVER_PRESETS[0].url);
  const [formAuthorName, setFormAuthorName] = useState('Leteski Team');
  const [formAuthorRole, setFormAuthorRole] = useState('Community Mentor');
  const [formAuthorAvatar, setFormAuthorAvatar] = useState(DEFAULT_AVATAR);
  const [formReadTime, setFormReadTime] = useState('5 min read');
  const [formTags, setFormTags] = useState('Skill Swap, Education, Guides');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formHeading, setFormHeading] = useState('');
  const [formParagraph1, setFormParagraph1] = useState('');
  const [formParagraph2, setFormParagraph2] = useState('');
  const [formQuote, setFormQuote] = useState('');
  const [formTakeaway, setFormTakeaway] = useState('');

  // Load persisted blogs
  const loadBlogs = useCallback(async () => {
    setLoading(true);
    try {
      const stored = await getPersistedBlogs();
      setBlogs(stored);
    } catch (e) {
      console.warn('[AdminBlogs] Failed to load blogs:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBlogs();
  }, [loadBlogs]);

  // Auto-generate slug from title
  const handleTitleChange = (val: string) => {
    setFormTitle(val);
    if (!editingId) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      setFormSlug(generated);
    }
  };

  // Open modal for Create
  const handleOpenCreate = () => {
    setEditingId(null);
    setFormTitle('');
    setFormSlug('');
    setFormExcerpt('');
    setFormCategory('Skill Exchange');
    setFormCoverImage(COVER_PRESETS[0].url);
    setFormAuthorName('Leteski Editorial');
    setFormAuthorRole('Community Mentor');
    setFormAuthorAvatar(DEFAULT_AVATAR);
    setFormReadTime('5 min read');
    setFormTags('Skill Swap, Education, Guides');
    setFormFeatured(false);
    setFormHeading('');
    setFormParagraph1('');
    setFormParagraph2('');
    setFormQuote('');
    setFormTakeaway('');
    setModalVisible(true);
  };

  // Open modal for Edit
  const handleOpenEdit = (post: BlogPost) => {
    setEditingId(post.id);
    setFormTitle(post.title);
    setFormSlug(post.slug);
    setFormExcerpt(post.excerpt);
    setFormCategory(post.category);
    setFormCoverImage(post.coverImage);
    setFormAuthorName(post.author.name);
    setFormAuthorRole(post.author.role);
    setFormAuthorAvatar(post.author.avatar);
    setFormReadTime(post.readTime);
    setFormTags(post.tags.join(', '));
    setFormFeatured(Boolean(post.featured));

    const firstSec = post.content?.[0];
    setFormHeading(firstSec?.heading || '');
    setFormParagraph1(firstSec?.paragraphs?.[0] || '');
    setFormParagraph2(firstSec?.paragraphs?.[1] || '');
    setFormQuote(firstSec?.quote || '');
    setFormTakeaway(firstSec?.keyTakeaways?.[0] || '');

    setModalVisible(true);
  };

  // Save (Create or Update)
  const handleSaveBlog = async () => {
    if (!formTitle.trim()) {
      showAlert('Required', 'Please enter a blog title.');
      return;
    }
    if (!formExcerpt.trim()) {
      showAlert('Required', 'Please enter a short excerpt or summary.');
      return;
    }

    const slug = formSlug.trim() || formTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const tagsArray = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const paragraphs: string[] = [];
    if (formParagraph1.trim()) paragraphs.push(formParagraph1.trim());
    if (formParagraph2.trim()) paragraphs.push(formParagraph2.trim());
    if (paragraphs.length === 0) {
      paragraphs.push(formExcerpt.trim());
    }

    const keyTakeaways: string[] = [];
    if (formTakeaway.trim()) keyTakeaways.push(formTakeaway.trim());

    const postPayload: BlogPost = {
      id: editingId || `blog-${Date.now()}`,
      slug,
      title: formTitle.trim(),
      excerpt: formExcerpt.trim(),
      category: formCategory,
      categoryColor: CATEGORY_COLORS[formCategory] || '#4F46E5',
      coverImage: formCoverImage,
      author: {
        name: formAuthorName.trim() || 'Leteski Team',
        role: formAuthorRole.trim() || 'Community Guide',
        avatar: formAuthorAvatar,
      },
      publishedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      readTime: formReadTime.trim() || '5 min read',
      tags: tagsArray.length > 0 ? tagsArray : ['Skill Swap', 'Guides'],
      featured: formFeatured,
      content: [
        {
          heading: formHeading.trim() || undefined,
          paragraphs,
          quote: formQuote.trim() || undefined,
          keyTakeaways: keyTakeaways.length > 0 ? keyTakeaways : undefined,
        },
      ],
    };

    let updated: BlogPost[];
    if (editingId) {
      updated = blogs.map((b) => (b.id === editingId ? postPayload : b));
    } else {
      updated = [postPayload, ...blogs];
    }

    setBlogs(updated);
    await savePersistedBlogs(updated);
    setModalVisible(false);
    showAlert('Success', editingId ? 'Blog post updated successfully!' : 'New blog published to website!');
  };

  // Toggle Featured status
  const handleToggleFeatured = async (post: BlogPost) => {
    const updated = blogs.map((b) => (b.id === post.id ? { ...b, featured: !b.featured } : b));
    setBlogs(updated);
    await savePersistedBlogs(updated);
  };

  // Delete blog
  const handleDeleteBlog = (post: BlogPost) => {
    showAlert('Delete Article', `Are you sure you want to delete "${post.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const updated = blogs.filter((b) => b.id !== post.id);
          setBlogs(updated);
          await savePersistedBlogs(updated);
          showAlert('Deleted', 'The blog article was removed.');
        },
      },
    ]);
  };

  // Filtered blogs for view
  const filteredBlogs = useMemo(() => {
    return blogs.filter((post) => {
      if (selectedCategory !== 'All' && post.category !== selectedCategory) return false;
      if (onlyFeatured && !post.featured) return false;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.author.name.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [blogs, selectedCategory, onlyFeatured, searchQuery]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ============================================================= */}
      {/* ADMIN HEADER */}
      {/* ============================================================= */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <View style={styles.topBarLeft}>
            {adminRole === 'blog_manager' ? (
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={handleLogout}
                activeOpacity={0.8}
              >
                <LogOut size={16} color="#F87171" />
                <Text style={styles.logoutBtnText}>Logout</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.backBtn} onPress={() => router.push('/admin')} activeOpacity={0.8}>
                <ArrowLeft size={20} color="#F8FAFC" />
              </TouchableOpacity>
            )}
            <View>
              <View style={styles.titleRow}>
                <BookOpen size={20} color="#818CF8" />
                <Text style={styles.headerTitle}>Blog Management</Text>
                {adminRole === 'blog_manager' && (
                  <View style={styles.roleBadge}>
                    <Shield size={12} color="#38BDF8" />
                    <Text style={styles.roleBadgeText}>Blogs Manager</Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerSubtitle}>
                {adminRole === 'blog_manager'
                  ? 'Create, edit & manage articles on Leteski'
                  : 'Create, edit & upload blogs to leteski.com/blogs'}
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.createBtn} onPress={handleOpenCreate} activeOpacity={0.85}>
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.createBtnText}>Upload New Blog</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.mainScroll} contentContainerStyle={styles.scrollContent}>
        {/* ============================================================= */}
        {/* STATS SUMMARY BAR */}
        {/* ============================================================= */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{blogs.length}</Text>
            <Text style={styles.statLabel}>Total Articles</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: '#F59E0B' }]}>
              {blogs.filter((b) => b.featured).length}
            </Text>
            <Text style={styles.statLabel}>Featured on Home</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: '#10B981' }]}>
              {BLOG_CATEGORIES.length - 1}
            </Text>
            <Text style={styles.statLabel}>Categories</Text>
          </View>
          <TouchableOpacity
            style={styles.viewSiteCard}
            onPress={() => router.push('/blogs')}
            activeOpacity={0.85}
          >
            <ExternalLink size={16} color="#818CF8" />
            <Text style={styles.viewSiteText}>Open Website Blogs</Text>
          </TouchableOpacity>
        </View>

        {/* ============================================================= */}
        {/* SEARCH & FILTER CONTROLS */}
        {/* ============================================================= */}
        <View style={styles.filterSection}>
          <View style={styles.searchWrap}>
            <Search size={16} color="#94A3B8" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search blogs by title, tag, or author..."
              placeholderTextColor="#64748B"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={15} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.filterRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
              {BLOG_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catPill, isActive && styles.catPillActive]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Text style={[styles.catPillText, isActive && styles.catPillTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.featuredToggle, onlyFeatured && styles.featuredToggleActive]}
              onPress={() => setOnlyFeatured(!onlyFeatured)}
            >
              <Star size={13} color={onlyFeatured ? '#F59E0B' : '#94A3B8'} fill={onlyFeatured ? '#F59E0B' : 'none'} />
              <Text style={[styles.featuredToggleText, onlyFeatured && styles.featuredToggleTextActive]}>
                Featured Only
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================= */}
        {/* ARTICLES LIST */}
        {/* ============================================================= */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#6366F1" />
            <Text style={styles.loadingText}>Loading blog articles...</Text>
          </View>
        ) : filteredBlogs.length === 0 ? (
          <View style={styles.emptyBox}>
            <BookOpen size={40} color="#475569" />
            <Text style={styles.emptyTitle}>No matching blogs</Text>
            <Text style={styles.emptySubtitle}>Try resetting filters or click "Upload New Blog" to create one.</Text>
          </View>
        ) : (
          <View style={styles.blogsGrid}>
            {filteredBlogs.map((post) => (
              <View key={post.id} style={styles.blogCard}>
                <View style={styles.cardCoverWrap}>
                  <Image source={{ uri: post.coverImage }} style={styles.cardCover} resizeMode="cover" />
                  <View style={styles.cardBadges}>
                    <View style={[styles.catBadge, { backgroundColor: 'rgba(15, 23, 42, 0.85)' }]}>
                      <Text style={[styles.catBadgeText, { color: post.categoryColor }]}>{post.category}</Text>
                    </View>
                    {post.featured && (
                      <View style={styles.starBadge}>
                        <Star size={11} color="#F59E0B" fill="#F59E0B" />
                        <Text style={styles.starBadgeText}>Featured</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.cardMetaRow}>
                    <View style={styles.metaItem}>
                      <Clock size={12} color="#94A3B8" />
                      <Text style={styles.metaText}>{post.readTime}</Text>
                    </View>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.metaText}>{post.publishedAt}</Text>
                  </View>

                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {post.title}
                  </Text>
                  <Text style={styles.cardExcerpt} numberOfLines={2}>
                    {post.excerpt}
                  </Text>

                  {/* Author Row */}
                  <View style={styles.authorRow}>
                    <UserAvatar uri={post.author.avatar} style={styles.authorAvatar} resizeMode="cover" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.authorName} numberOfLines={1}>{post.author.name}</Text>
                      <Text style={styles.authorRole} numberOfLines={1}>{post.author.role}</Text>
                    </View>
                  </View>

                  {/* Action Bar */}
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleToggleFeatured(post)}
                      activeOpacity={0.8}
                    >
                      <Star size={14} color={post.featured ? '#F59E0B' : '#94A3B8'} fill={post.featured ? '#F59E0B' : 'none'} />
                      <Text style={[styles.actionBtnText, post.featured && { color: '#F59E0B' }]}>
                        {post.featured ? 'Featured' : 'Feature'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleOpenEdit(post)}
                      activeOpacity={0.8}
                    >
                      <Edit3 size={14} color="#818CF8" />
                      <Text style={[styles.actionBtnText, { color: '#818CF8' }]}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleDeleteBlog(post)}
                      activeOpacity={0.8}
                    >
                      <Trash2 size={14} color="#EF4444" />
                      <Text style={[styles.actionBtnText, { color: '#EF4444' }]}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* ============================================================= */}
      {/* CREATE / EDIT BLOG MODAL */}
      {/* ============================================================= */}
      <Modal visible={modalVisible} animationType="slide" transparent={false} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalRoot}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <BookOpen size={20} color="#818CF8" />
              <Text style={styles.modalTitle}>{editingId ? 'Edit Blog Article' : 'Upload New Blog Article'}</Text>
            </View>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalVisible(false)}>
              <X size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Form ScrollView */}
          <ScrollView style={styles.formScroll} contentContainerStyle={styles.formContent}>
            {/* Title */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Article Title *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. How to Master 1-on-1 Skill Swapping on Leteski"
                placeholderTextColor="#64748B"
                value={formTitle}
                onChangeText={handleTitleChange}
              />
            </View>

            {/* Slug */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>URL Slug</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. how-to-master-skill-swapping"
                placeholderTextColor="#64748B"
                value={formSlug}
                onChangeText={setFormSlug}
              />
              <Text style={styles.fieldHint}>Will be visible as: leteski.com/blogs#{formSlug || 'slug'}</Text>
            </View>

            {/* Category Selector */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Category *</Text>
              <View style={styles.catGrid}>
                {BLOG_CATEGORIES.filter((c) => c !== 'All').map((cat) => {
                  const isSelected = formCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catSelectBtn, isSelected && styles.catSelectBtnActive]}
                      onPress={() => setFormCategory(cat as any)}
                    >
                      <Text style={[styles.catSelectText, isSelected && styles.catSelectTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Read Time & Featured Switch */}
            <View style={styles.twoColRow}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Read Time</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. 5 min read"
                  placeholderTextColor="#64748B"
                  value={formReadTime}
                  onChangeText={setFormReadTime}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1, justifyContent: 'center' }]}>
                <Text style={styles.fieldLabel}>Feature on Homepage</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                  <Switch
                    value={formFeatured}
                    onValueChange={setFormFeatured}
                    trackColor={{ false: '#334155', true: '#4F46E5' }}
                    thumbColor={formFeatured ? '#818CF8' : '#94A3B8'}
                  />
                  <Text style={{ color: formFeatured ? '#F59E0B' : '#94A3B8', fontSize: 13, fontWeight: '700' }}>
                    {formFeatured ? 'Featured (Shown on Home)' : 'Standard'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Excerpt */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Short Excerpt / Summary *</Text>
              <TextInput
                style={[styles.textInput, styles.textAreaSmall]}
                placeholder="Brief 2-3 sentence overview displayed on blog cards and search results..."
                placeholderTextColor="#64748B"
                value={formExcerpt}
                onChangeText={setFormExcerpt}
                multiline
                numberOfLines={3}
              />
            </View>

            {/* Cover Image URL & Presets */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Cover Image (16:9 Aspect Ratio) *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="https://images.unsplash.com/photo-...?fit=crop&w=800&h=450"
                placeholderTextColor="#64748B"
                value={formCoverImage}
                onChangeText={setFormCoverImage}
              />
              <Text style={styles.fieldHint}>Quick Presets:</Text>
              <View style={styles.presetRow}>
                {COVER_PRESETS.map((p) => (
                  <TouchableOpacity
                    key={p.label}
                    style={[styles.presetPill, formCoverImage === p.url && styles.presetPillActive]}
                    onPress={() => setFormCoverImage(p.url)}
                  >
                    <Text style={[styles.presetPillText, formCoverImage === p.url && styles.presetPillTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {formCoverImage ? (
                <View style={styles.coverPreviewWrapper}>
                  <Image source={{ uri: formCoverImage }} style={styles.coverPreview} resizeMode="cover" />
                </View>
              ) : null}
            </View>

            {/* Author Details */}
            <View style={styles.twoColRow}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Author Name</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Alex Morgan"
                  placeholderTextColor="#64748B"
                  value={formAuthorName}
                  onChangeText={setFormAuthorName}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Author Role</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Senior Tech Mentor"
                  placeholderTextColor="#64748B"
                  value={formAuthorRole}
                  onChangeText={setFormAuthorRole}
                />
              </View>
            </View>

            {/* Content Section: Heading & Paragraphs */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Section Heading (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Why Peer Learning Beats Recorded Courses"
                placeholderTextColor="#64748B"
                value={formHeading}
                onChangeText={setFormHeading}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Article Body - Paragraph 1 *</Text>
              <TextInput
                style={[styles.textInput, styles.textAreaLarge]}
                placeholder="Write the first main section of the article here..."
                placeholderTextColor="#64748B"
                value={formParagraph1}
                onChangeText={setFormParagraph1}
                multiline
                numberOfLines={6}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Article Body - Paragraph 2 (Optional)</Text>
              <TextInput
                style={[styles.textInput, styles.textAreaLarge]}
                placeholder="Write the second section or elaboration here..."
                placeholderTextColor="#64748B"
                value={formParagraph2}
                onChangeText={setFormParagraph2}
                multiline
                numberOfLines={6}
              />
            </View>

            {/* Highlight Quote */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Highlight Quote (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. In a barter economy, your expertise is the highest-value currency."
                placeholderTextColor="#64748B"
                value={formQuote}
                onChangeText={setFormQuote}
              />
            </View>

            {/* Key Takeaway */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Key Takeaway (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Agree on session duration and specific learning targets before every call."
                placeholderTextColor="#64748B"
                value={formTakeaway}
                onChangeText={setFormTakeaway}
              />
            </View>

            {/* Tags */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Tags (comma-separated)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Skill Swap, Barter, Interview Prep"
                placeholderTextColor="#64748B"
                value={formTags}
                onChangeText={setFormTags}
              />
            </View>

            {/* Submit Bar */}
            <View style={styles.modalSubmitRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.publishBtn} onPress={handleSaveBlog} activeOpacity={0.88}>
                <Check size={16} color="#FFFFFF" />
                <Text style={styles.publishBtnText}>
                  {editingId ? 'Save & Update Article' : 'Publish Blog to Website'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0F1D',
  },
  topBar: {
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  topBarInner: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#1E293B',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#EF444420',
    borderWidth: 1,
    borderColor: '#EF444450',
    gap: 6,
  },
  logoutBtnText: {
    color: '#F87171',
    fontSize: 13,
    fontWeight: '700',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0284C720',
    borderWidth: 1,
    borderColor: '#38BDF850',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginLeft: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#4F46E5',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  createBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  mainScroll: {
    flex: 1,
  },
  scrollContent: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    padding: 20,
    paddingBottom: 60,
  },

  /* STATS ROW */
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 24,
  },
  statBox: {
    flex: 1,
    minWidth: 140,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statVal: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  viewSiteCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: 'rgba(79, 70, 229, 0.15)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#4F46E5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  viewSiteText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#818CF8',
  },

  /* FILTERS */
  filterSection: {
    marginBottom: 24,
    gap: 12,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: '#F8FAFC',
    fontSize: 14,
    outlineWidth: 0 as any,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  catScroll: {
    flexDirection: 'row',
    gap: 6,
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  catPillActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  catPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  featuredToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  featuredToggleActive: {
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  featuredToggleText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  featuredToggleTextActive: {
    color: '#F59E0B',
    fontWeight: '700',
  },

  /* BLOGS GRID */
  blogsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -10,
  },
  blogCard: {
    width: '100%',
    maxWidth: 580,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  cardCoverWrap: {
    position: 'relative',
    height: 180,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1E293B',
  },
  cardCover: {
    width: '100%',
    height: '100%',
  },
  cardBadges: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  starBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
  },
  starBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F59E0B',
  },
  cardBody: {
    backgroundColor: '#1E293B',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#334155',
    padding: 16,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  metaDot: {
    color: '#64748B',
    marginHorizontal: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    lineHeight: 22,
    marginBottom: 6,
  },
  cardExcerpt: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 18,
    marginBottom: 14,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
  },
  authorAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  authorName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  authorRole: {
    fontSize: 11,
    color: '#64748B',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#334155',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#0F172A',
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },

  /* EMPTY & LOADING */
  loadingBox: {
    padding: 48,
    alignItems: 'center',
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 10,
    fontSize: 13,
  },
  emptyBox: {
    padding: 48,
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 12,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },

  /* MODAL */
  modalRoot: {
    flex: 1,
    backgroundColor: '#0A0F1D',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  modalCloseBtn: {
    padding: 6,
  },
  formScroll: {
    flex: 1,
  },
  formContent: {
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
    padding: 24,
    paddingBottom: 64,
    gap: 18,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  fieldHint: {
    fontSize: 11,
    color: '#64748B',
  },
  textInput: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
    outlineWidth: 0 as any,
  },
  textAreaSmall: {
    height: 80,
    textAlignVertical: 'top',
  },
  textAreaLarge: {
    height: 140,
    textAlignVertical: 'top',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catSelectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  catSelectBtnActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#818CF8',
  },
  catSelectText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  catSelectTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 14,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  presetPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  presetPillActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  presetPillText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  presetPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  coverPreviewWrapper: {
    height: 180,
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  coverPreview: {
    width: '100%',
    height: '100%',
  },
  modalSubmitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: '#1E293B',
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: '#1E293B',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
  },
  publishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#4F46E5',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  publishBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
