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
  ChevronUp,
  ChevronDown,
  Eye,
  Bold,
  Type,
  Quote,
  ListChecks,
  Link2,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import UserAvatar from '@/components/UserAvatar';
import { useAlert } from '@/providers/alert';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAdmin, ADMIN_TOKEN_KEY } from '@/providers/admin';
import {
  BlogPost,
  BlogContentSection,
  BLOG_CATEGORIES,
  BLOG_POSTS,
  getPersistedBlogs,
  savePersistedBlogs,
  createBlogAPI,
  updateBlogAPI,
  toggleFeaturedBlogAPI,
  deleteBlogAPI,
} from '@/constants/blogs';

const BLOG_DRAFT_STORAGE_KEY = '@skillswap/admin_blog_draft';

interface BlogDraft {
  title: string;
  slug: string;
  excerpt: string;
  category: BlogPost['category'];
  coverImage: string;
  authorName: string;
  authorRole: string;
  authorAvatar: string;
  readTime: string;
  tags: string;
  featured: boolean;
  sections: BlogContentSection[];
  updatedAt: string;
}

const createEmptySection = (): BlogContentSection => ({
  heading: '',
  subheading: '',
  image: '',
  imageCaption: '',
  paragraphs: [''],
  quote: '',
  keyPointsTitle: 'Key Takeaways',
  keyTakeaways: [],
});

const INTERNAL_PAGE_LINKS = [
  { label: 'Home', url: '/' },
  { label: 'Skill Swap', url: '/swap' },
  { label: 'Teach', url: '/teach' },
  { label: 'Learn', url: '/learn' },
  { label: 'All Blogs', url: '/blogs' },
  { label: 'Login / Sign Up', url: '/login' },
  { label: 'About Us', url: '/about' },
  { label: 'Contact', url: '/contact' },
  { label: 'Help / FAQs', url: '/help' },
];

const renderPreviewFormattedText = (raw: string, baseStyle: any) => {
  const tokens = raw.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <Text style={baseStyle}>
      {tokens.map((token, i) => {
        const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (linkMatch) {
          return (
            <Text key={i} style={{ color: '#4F46E5', fontWeight: '600', textDecorationLine: 'underline' }}>
              {linkMatch[1]}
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
  const { isAdminAuthenticated, adminRole, adminToken, adminLogout } = useAdmin();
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
  const [saving, setSaving] = useState(false);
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
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [formSections, setFormSections] = useState<BlogContentSection[]>([createEmptySection()]);
  const [linkTarget, setLinkTarget] = useState<{ secIdx: number; pIdx: number } | null>(null);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [savedDraft, setSavedDraft] = useState<BlogDraft | null>(null);
  const [seoModalVisible, setSeoModalVisible] = useState(false);
  const [seoTargetPost, setSeoTargetPost] = useState<BlogPost | null>(null);
  const [seoTitleInput, setSeoTitleInput] = useState('');
  const [seoDescInput, setSeoDescInput] = useState('');
  const [seoKeywordsInput, setSeoKeywordsInput] = useState('');
  const [seoSchemaInput, setSeoSchemaInput] = useState('');
  const [seoSaving, setSeoSaving] = useState(false);

  // Load saved new-blog draft on mount (survives page refresh / back navigation)
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(BLOG_DRAFT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as BlogDraft;
          if (parsed && typeof parsed === 'object') {
            setSavedDraft(parsed);
          }
        }
      } catch {
        // ignore corrupted draft
      }
    })();
  }, []);

  const clearDraft = useCallback(async () => {
    setSavedDraft(null);
    try {
      await AsyncStorage.removeItem(BLOG_DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Auto-save new blog form as draft whenever admin types
  useEffect(() => {
    if (!modalVisible || editingId) return;

    const hasContent =
      formTitle.trim().length > 0 ||
      formExcerpt.trim().length > 0 ||
      formSections.some(
        (s) =>
          (s.heading || '').trim().length > 0 ||
          (s.subheading || '').trim().length > 0 ||
          (s.image || '').trim().length > 0 ||
          (s.quote || '').trim().length > 0 ||
          s.paragraphs.some((p) => p.trim().length > 0) ||
          (s.keyTakeaways || []).some((k) => k.trim().length > 0)
      );

    if (!hasContent) return;

    const timer = setTimeout(() => {
      const draft: BlogDraft = {
        title: formTitle,
        slug: formSlug,
        excerpt: formExcerpt,
        category: formCategory,
        coverImage: formCoverImage,
        authorName: formAuthorName,
        authorRole: formAuthorRole,
        authorAvatar: formAuthorAvatar,
        readTime: formReadTime,
        tags: formTags,
        featured: formFeatured,
        sections: formSections,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setSavedDraft(draft);
      AsyncStorage.setItem(BLOG_DRAFT_STORAGE_KEY, JSON.stringify(draft)).catch(() => {});
    }, 250);

    return () => clearTimeout(timer);
  }, [
    modalVisible,
    editingId,
    formTitle,
    formSlug,
    formExcerpt,
    formCategory,
    formCoverImage,
    formAuthorName,
    formAuthorRole,
    formAuthorAvatar,
    formReadTime,
    formTags,
    formFeatured,
    formSections,
  ]);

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

  // Open modal for Create (automatically resumes saved draft if one exists)
  const applyEmptyCreateForm = () => {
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
    setEditorMode('edit');
    setFormSections([createEmptySection()]);
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setEditorMode('edit');
    if (savedDraft) {
      setFormTitle(savedDraft.title || '');
      setFormSlug(savedDraft.slug || '');
      setFormExcerpt(savedDraft.excerpt || '');
      setFormCategory(savedDraft.category || 'Skill Exchange');
      setFormCoverImage(savedDraft.coverImage || COVER_PRESETS[0].url);
      setFormAuthorName(savedDraft.authorName || 'Leteski Editorial');
      setFormAuthorRole(savedDraft.authorRole || 'Community Mentor');
      setFormAuthorAvatar(savedDraft.authorAvatar || DEFAULT_AVATAR);
      setFormReadTime(savedDraft.readTime || '5 min read');
      setFormTags(savedDraft.tags || 'Skill Swap, Education, Guides');
      setFormFeatured(Boolean(savedDraft.featured));
      setFormSections(
        Array.isArray(savedDraft.sections) && savedDraft.sections.length > 0
          ? savedDraft.sections
          : [createEmptySection()]
      );
    } else {
      applyEmptyCreateForm();
    }
    setModalVisible(true);
  };

  const handleStartFresh = async () => {
    await clearDraft();
    applyEmptyCreateForm();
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
    setEditorMode('edit');

    const mappedSections: BlogContentSection[] =
      post.content && post.content.length > 0
        ? post.content.map((sec) => ({
            heading: sec.heading || '',
            subheading: sec.subheading || '',
            image: sec.image || '',
            imageCaption: sec.imageCaption || '',
            paragraphs: sec.paragraphs && sec.paragraphs.length > 0 ? [...sec.paragraphs] : [''],
            quote: sec.quote || '',
            keyPointsTitle: sec.keyPointsTitle || 'Key Takeaways',
            keyTakeaways: sec.keyTakeaways ? [...sec.keyTakeaways] : [],
          }))
        : [createEmptySection()];
    setFormSections(mappedSections);

    setModalVisible(true);
  };

  // CMS Section helpers
  const addSection = () => {
    setFormSections((prev) => [...prev, createEmptySection()]);
  };

  const removeSection = (secIdx: number) => {
    setFormSections((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== secIdx)));
  };

  const moveSection = (secIdx: number, dir: -1 | 1) => {
    setFormSections((prev) => {
      const targetIdx = secIdx + dir;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[secIdx];
      copy[secIdx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const updateSectionField = (
    secIdx: number,
    field: 'heading' | 'subheading' | 'image' | 'imageCaption' | 'quote' | 'keyPointsTitle',
    value: string
  ) => {
    setFormSections((prev) =>
      prev.map((sec, i) => (i === secIdx ? { ...sec, [field]: value } : sec))
    );
  };

  const addParagraph = (secIdx: number) => {
    setFormSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx ? { ...sec, paragraphs: [...sec.paragraphs, ''] } : sec
      )
    );
  };

  const updateParagraph = (secIdx: number, pIdx: number, value: string) => {
    setFormSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? { ...sec, paragraphs: sec.paragraphs.map((p, j) => (j === pIdx ? value : p)) }
          : sec
      )
    );
  };

  const removeParagraph = (secIdx: number, pIdx: number) => {
    setFormSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx && sec.paragraphs.length > 1
          ? { ...sec, paragraphs: sec.paragraphs.filter((_, j) => j !== pIdx) }
          : sec
      )
    );
  };

  const insertFormatSnippet = (secIdx: number, pIdx: number, type: 'bold' | 'light') => {
    const snippet = type === 'bold' ? '**bold text**' : '*light text*';
    setFormSections((prev) =>
      prev.map((sec, i) => {
        if (i !== secIdx) return sec;
        const nextParas = sec.paragraphs.map((p, j) => {
          if (j !== pIdx) return p;
          const sep = p.length > 0 && !p.endsWith(' ') ? ' ' : '';
          return `${p}${sep}${snippet}`;
        });
        return { ...sec, paragraphs: nextParas };
      })
    );
  };

  const openLinkInserter = (secIdx: number, pIdx: number) => {
    if (linkTarget && linkTarget.secIdx === secIdx && linkTarget.pIdx === pIdx) {
      setLinkTarget(null);
      return;
    }
    setLinkTarget({ secIdx, pIdx });
    setLinkText('');
    setLinkUrl('');
  };

  const insertLinkIntoParagraph = () => {
    if (!linkTarget) return;
    const cleanText = linkText.trim() || 'Click here';
    const cleanUrl = linkUrl.trim();
    if (!cleanUrl) {
      showAlert('URL Required', 'Please enter a page path (e.g. /swap) or backlink URL (e.g. https://...).');
      return;
    }
    const markdownLink = `[${cleanText}](${cleanUrl})`;
    setFormSections((prev) =>
      prev.map((sec, i) => {
        if (i !== linkTarget.secIdx) return sec;
        const nextParas = sec.paragraphs.map((p, j) => {
          if (j !== linkTarget.pIdx) return p;
          const sep = p.length > 0 && !p.endsWith(' ') ? ' ' : '';
          return `${p}${sep}${markdownLink}`;
        });
        return { ...sec, paragraphs: nextParas };
      })
    );
    setLinkTarget(null);
    setLinkText('');
    setLinkUrl('');
  };

  const addKeyPoint = (secIdx: number) => {
    setFormSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? { ...sec, keyTakeaways: [...(sec.keyTakeaways || []), ''] }
          : sec
      )
    );
  };

  const updateKeyPoint = (secIdx: number, kIdx: number, value: string) => {
    setFormSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              keyTakeaways: (sec.keyTakeaways || []).map((k, j) => (j === kIdx ? value : k)),
            }
          : sec
      )
    );
  };

  const removeKeyPoint = (secIdx: number, kIdx: number) => {
    setFormSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              keyTakeaways: (sec.keyTakeaways || []).filter((_, j) => j !== kIdx),
            }
          : sec
      )
    );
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

    const sanitizedContent: BlogContentSection[] = formSections
      .map((sec) => {
        const paragraphs = sec.paragraphs.map((p) => p.trim()).filter(Boolean);
        const keyTakeaways = (sec.keyTakeaways || []).map((k) => k.trim()).filter(Boolean);
        const image = sec.image?.trim() || undefined;
        return {
          heading: sec.heading?.trim() || undefined,
          subheading: sec.subheading?.trim() || undefined,
          image,
          imageCaption: image && sec.imageCaption?.trim() ? sec.imageCaption.trim() : undefined,
          paragraphs,
          quote: sec.quote?.trim() || undefined,
          keyPointsTitle:
            keyTakeaways.length > 0 && sec.keyPointsTitle?.trim()
              ? sec.keyPointsTitle.trim()
              : undefined,
          keyTakeaways: keyTakeaways.length > 0 ? keyTakeaways : undefined,
        };
      })
      .filter(
        (sec) =>
          sec.heading ||
          sec.subheading ||
          sec.image ||
          sec.paragraphs.length > 0 ||
          sec.quote ||
          (sec.keyTakeaways && sec.keyTakeaways.length > 0)
      );

    if (sanitizedContent.length === 0) {
      sanitizedContent.push({ paragraphs: [formExcerpt.trim()] });
    }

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
      content: sanitizedContent,
    };

    setSaving(true);
    try {
      const token = adminToken || (await AsyncStorage.getItem(ADMIN_TOKEN_KEY)) || '';
      if (!token) {
        showAlert('Session Expired', 'Please log in again as admin to publish blogs.');
        return;
      }

      const savedBlog = editingId
        ? await updateBlogAPI(editingId, postPayload, token)
        : await createBlogAPI(postPayload, token);

      let updated: BlogPost[];
      if (editingId) {
        updated = blogs.map((b) => (b.id === editingId ? savedBlog : b));
      } else {
        updated = [savedBlog, ...blogs];
      }

      setBlogs(updated);
      await savePersistedBlogs(updated);
      if (!editingId) {
        await clearDraft();
      }
      setModalVisible(false);

      // Open Post-Publish SEO & Schema configuration modal
      const defaultSchemaObj = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `https://leteski.com/blogs/${savedBlog.slug}`,
        },
        headline: savedBlog.title,
        description: savedBlog.excerpt,
        image: savedBlog.coverImage,
        author: {
          '@type': 'Person',
          name: savedBlog.author?.name || 'Leteski Team',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Leteski',
          url: 'https://leteski.com',
        },
      };
      setSeoTargetPost(savedBlog);
      setSeoTitleInput(savedBlog.seoTitle || `${savedBlog.title} — Leteski Blog & Guides`);
      setSeoDescInput(savedBlog.seoDescription || savedBlog.excerpt);
      setSeoKeywordsInput(savedBlog.seoKeywords || (savedBlog.tags || []).join(', '));
      setSeoSchemaInput(savedBlog.seoSchema || JSON.stringify(defaultSchemaObj, null, 2));
      setSeoModalVisible(true);
    } catch (err: any) {
      showAlert('Publish Failed', err?.message || 'Could not save blog to server database.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSeoAndSchema = async () => {
    if (!seoTargetPost) return;
    const trimmedSchema = seoSchemaInput.trim();
    if (trimmedSchema) {
      try {
        JSON.parse(trimmedSchema);
      } catch {
        showAlert('Invalid JSON-LD Schema', 'Please enter valid JSON for the Schema markup, or clear it.');
        return;
      }
    }

    setSeoSaving(true);
    try {
      const token = adminToken || (await AsyncStorage.getItem(ADMIN_TOKEN_KEY)) || '';
      if (!token) {
        showAlert('Session Expired', 'Please log in again as admin.');
        return;
      }
      const updatedPayload: BlogPost = {
        ...seoTargetPost,
        seoTitle: seoTitleInput.trim() || undefined,
        seoDescription: seoDescInput.trim() || undefined,
        seoKeywords: seoKeywordsInput.trim() || undefined,
        seoSchema: trimmedSchema || undefined,
      };
      const saved = await updateBlogAPI(seoTargetPost.id, updatedPayload, token);
      const updatedList = blogs.map((b) => (b.id === saved.id ? saved : b));
      setBlogs(updatedList);
      await savePersistedBlogs(updatedList);
      setSeoModalVisible(false);
      showAlert('SEO & Schema Saved', 'Meta tags and JSON-LD schema are now live on this blog post!');
    } catch (err: any) {
      showAlert('Save Failed', err?.message || 'Could not save SEO & Schema.');
    } finally {
      setSeoSaving(false);
    }
  };

  // Toggle Featured status
  const handleToggleFeatured = async (post: BlogPost) => {
    const nextFeatured = !post.featured;
    const optimistic = blogs.map((b) => (b.id === post.id ? { ...b, featured: nextFeatured } : b));
    setBlogs(optimistic);
    try {
      const token = adminToken || (await AsyncStorage.getItem(ADMIN_TOKEN_KEY)) || '';
      if (token) {
        await toggleFeaturedBlogAPI(post.id, nextFeatured, post, token);
      }
      await savePersistedBlogs(optimistic);
    } catch (err: any) {
      setBlogs(blogs);
      showAlert('Error', err?.message || 'Failed to update featured status.');
    }
  };

  // Delete blog
  const handleDeleteBlog = (post: BlogPost) => {
    showAlert('Delete Article', `Are you sure you want to delete "${post.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const token = adminToken || (await AsyncStorage.getItem(ADMIN_TOKEN_KEY)) || '';
            if (token) {
              await deleteBlogAPI(post.id, token);
            }
            const updated = blogs.filter((b) => b.id !== post.id);
            setBlogs(updated);
            await savePersistedBlogs(updated);
            showAlert('Deleted', 'The blog article was removed from database.');
          } catch (err: any) {
            showAlert('Error', err?.message || 'Failed to delete blog article.');
          }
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
        {/* UNSAVED DRAFT BANNER */}
        {/* ============================================================= */}
        {savedDraft && (
          <View style={styles.draftBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.draftBannerTitle}>
                Unsaved Draft: {savedDraft.title?.trim() || 'Untitled Blog Post'}
              </Text>
              <Text style={styles.draftBannerSub}>
                Auto-saved at {savedDraft.updatedAt} • Your progress was preserved
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                style={styles.draftDiscardBtn}
                onPress={() => clearDraft()}
                activeOpacity={0.8}
              >
                <Text style={styles.draftDiscardBtnText}>Discard</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.draftResumeBtn}
                onPress={handleOpenCreate}
                activeOpacity={0.85}
              >
                <Edit3 size={13} color="#FFFFFF" />
                <Text style={styles.draftResumeBtnText}>Continue Draft</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={styles.modeToggleWrap}>
                <TouchableOpacity
                  style={[styles.modeToggleBtn, editorMode === 'edit' && styles.modeToggleBtnActive]}
                  onPress={() => setEditorMode('edit')}
                >
                  <Edit3 size={13} color={editorMode === 'edit' ? '#FFFFFF' : '#94A3B8'} />
                  <Text style={[styles.modeToggleText, editorMode === 'edit' && styles.modeToggleTextActive]}>
                    CMS Editor
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeToggleBtn, editorMode === 'preview' && styles.modeToggleBtnActive]}
                  onPress={() => setEditorMode('preview')}
                >
                  <Eye size={13} color={editorMode === 'preview' ? '#FFFFFF' : '#94A3B8'} />
                  <Text style={[styles.modeToggleText, editorMode === 'preview' && styles.modeToggleTextActive]}>
                    Preview
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setModalVisible(false)}>
                <X size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>
          </View>

          {editorMode === 'preview' ? (
            <ScrollView style={styles.formScroll} contentContainerStyle={styles.previewContainer}>
              <View style={styles.previewPaper}>
                <Text style={styles.previewCategory}>{formCategory}</Text>
                <Text style={styles.previewTitle}>{formTitle.trim() || 'Untitled Blog Article'}</Text>
                <Text style={styles.previewMeta}>
                  {formAuthorName || 'Leteski Team'} • {formReadTime || '5 min read'}
                </Text>
                {formCoverImage ? (
                  <Image source={{ uri: formCoverImage }} style={styles.previewCover} resizeMode="cover" />
                ) : null}
                <Text style={styles.previewLead}>
                  {formExcerpt.trim() || 'Article summary / lead paragraph will appear here.'}
                </Text>
                {formSections.map((sec, idx) => (
                  <View key={idx} style={styles.previewSection}>
                    {sec.heading?.trim() ? (
                      <Text style={styles.previewHeading}>{sec.heading.trim()}</Text>
                    ) : null}
                    {sec.subheading?.trim() ? (
                      <Text style={styles.previewSubheading}>{sec.subheading.trim()}</Text>
                    ) : null}
                    {sec.image?.trim() ? (
                      <View style={{ marginBottom: 14 }}>
                        <Image
                          source={{ uri: sec.image.trim() }}
                          style={styles.previewSectionImage}
                          resizeMode="cover"
                        />
                        {sec.imageCaption?.trim() ? (
                          <Text style={styles.previewImageCaption}>{sec.imageCaption.trim()}</Text>
                        ) : null}
                      </View>
                    ) : null}
                    {sec.paragraphs
                      .filter((p) => p.trim())
                      .map((p, pIdx) => (
                        <View key={pIdx} style={{ marginBottom: 14 }}>
                          {renderPreviewFormattedText(p, styles.previewParagraph)}
                        </View>
                      ))}
                    {sec.quote?.trim() ? (
                      <View style={styles.previewQuoteBox}>
                        {renderPreviewFormattedText(`“${sec.quote.trim()}”`, styles.previewQuoteText)}
                      </View>
                    ) : null}
                    {sec.keyTakeaways && sec.keyTakeaways.some((k) => k.trim()) ? (
                      <View style={styles.previewTakeawaysCard}>
                        <Text style={styles.previewTakeawaysTitle}>
                          {sec.keyPointsTitle?.trim() || 'Key Takeaways'}
                        </Text>
                        {sec.keyTakeaways
                          .filter((k) => k.trim())
                          .map((item, kIdx) => (
                            <View key={kIdx} style={styles.previewTakeawayRow}>
                              <CheckCircle2 size={15} color="#10B981" style={{ marginTop: 3 }} />
                              <View style={{ flex: 1 }}>
                                {renderPreviewFormattedText(item, styles.previewTakeawayText)}
                              </View>
                            </View>
                          ))}
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            </ScrollView>
          ) : (
          /* Form ScrollView */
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

            {/* Rich Multi-Section CMS Content */}
            <View style={styles.cmsHeaderRow}>
              <View>
                <Text style={styles.cmsHeaderTitle}>Article Content Builder (CMS)</Text>
                <Text style={styles.cmsHeaderSub}>
                  Add multiple sections with headings, subheadings, paragraphs (**bold**, *light*), quotes &amp; key points.
                </Text>
              </View>
              <TouchableOpacity style={styles.addSectionBtn} onPress={addSection} activeOpacity={0.85}>
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.addSectionBtnText}>Add Section</Text>
              </TouchableOpacity>
            </View>

            {formSections.map((sec, secIdx) => (
              <View key={secIdx} style={styles.sectionCard}>
                <View style={styles.sectionCardHeader}>
                  <Text style={styles.sectionCardBadge}>Section {secIdx + 1}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TouchableOpacity
                      style={[styles.iconSmallBtn, secIdx === 0 && { opacity: 0.4 }]}
                      disabled={secIdx === 0}
                      onPress={() => moveSection(secIdx, -1)}
                    >
                      <ChevronUp size={15} color="#CBD5E1" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.iconSmallBtn, secIdx === formSections.length - 1 && { opacity: 0.4 }]}
                      disabled={secIdx === formSections.length - 1}
                      onPress={() => moveSection(secIdx, 1)}
                    >
                      <ChevronDown size={15} color="#CBD5E1" />
                    </TouchableOpacity>
                    {formSections.length > 1 && (
                      <TouchableOpacity
                        style={[styles.iconSmallBtn, { borderColor: '#7F1D1D', backgroundColor: '#450A0A' }]}
                        onPress={() => removeSection(secIdx)}
                      >
                        <Trash2 size={14} color="#FCA5A5" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Heading (H2) */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Heading (H2)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Why Skill Swapping Beats Traditional Online Courses"
                    placeholderTextColor="#64748B"
                    value={sec.heading || ''}
                    onChangeText={(val) => updateSectionField(secIdx, 'heading', val)}
                  />
                </View>

                {/* Subheading (H3) */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Subheading (H3 - Optional)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. How 1-on-1 accountability multiplies completion rates"
                    placeholderTextColor="#64748B"
                    value={sec.subheading || ''}
                    onChangeText={(val) => updateSectionField(secIdx, 'subheading', val)}
                  />
                </View>

                {/* Section Image (Optional) */}
                <View style={styles.fieldGroup}>
                  <View style={styles.subHeaderRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <ImageIcon size={14} color="#818CF8" />
                      <Text style={[styles.fieldLabel, { marginBottom: 0 }]}>Section Image URL (Optional)</Text>
                    </View>
                    {sec.image?.trim() ? (
                      <TouchableOpacity
                        style={styles.smallAddBtn}
                        onPress={() => {
                          updateSectionField(secIdx, 'image', '');
                          updateSectionField(secIdx, 'imageCaption', '');
                        }}
                      >
                        <X size={12} color="#F87171" />
                        <Text style={[styles.smallAddBtnText, { color: '#F87171' }]}>Clear Image</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="https://... (leave empty if no image needed)"
                    placeholderTextColor="#64748B"
                    value={sec.image || ''}
                    onChangeText={(val) => updateSectionField(secIdx, 'image', val)}
                    autoCapitalize="none"
                  />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {COVER_PRESETS.map((preset) => (
                        <TouchableOpacity
                          key={preset.label}
                          style={[
                            styles.formatBtn,
                            sec.image === preset.url && { borderColor: '#6366F1', backgroundColor: '#1E1B4B' },
                          ]}
                          onPress={() => updateSectionField(secIdx, 'image', preset.url)}
                        >
                          <Text style={styles.formatBtnText}>{preset.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                  {sec.image?.trim() ? (
                    <View style={{ marginTop: 8, gap: 8 }}>
                      <View style={styles.sectionImagePreviewWrap}>
                        <Image
                          source={{ uri: sec.image.trim() }}
                          style={styles.sectionImagePreview}
                          resizeMode="cover"
                        />
                      </View>
                      <TextInput
                        style={styles.textInput}
                        placeholder="Image Caption (Optional)"
                        placeholderTextColor="#64748B"
                        value={sec.imageCaption || ''}
                        onChangeText={(val) => updateSectionField(secIdx, 'imageCaption', val)}
                      />
                    </View>
                  ) : null}
                </View>

                {/* Paragraphs with Bold / Light formatting toolbar */}
                <View style={styles.fieldGroup}>
                  <View style={styles.subHeaderRow}>
                    <Text style={styles.fieldLabel}>Paragraphs</Text>
                    <TouchableOpacity style={styles.smallAddBtn} onPress={() => addParagraph(secIdx)}>
                      <Plus size={12} color="#818CF8" />
                      <Text style={styles.smallAddBtnText}>Add Paragraph</Text>
                    </TouchableOpacity>
                  </View>

                  {sec.paragraphs.map((para, pIdx) => (
                    <View key={pIdx} style={styles.paragraphBlock}>
                      <View style={styles.formatToolbar}>
                        <Text style={styles.paraIndexText}>Paragraph {pIdx + 1}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <TouchableOpacity
                            style={styles.formatBtn}
                            onPress={() => insertFormatSnippet(secIdx, pIdx, 'bold')}
                          >
                            <Bold size={12} color="#E2E8F0" />
                            <Text style={styles.formatBtnText}>Bold (**text**)</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.formatBtn}
                            onPress={() => insertFormatSnippet(secIdx, pIdx, 'light')}
                          >
                            <Type size={12} color="#94A3B8" />
                            <Text style={styles.formatBtnText}>Light (*text*)</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.formatBtn,
                              linkTarget?.secIdx === secIdx && linkTarget?.pIdx === pIdx && {
                                borderColor: '#6366F1',
                                backgroundColor: '#1E1B4B',
                              },
                            ]}
                            onPress={() => openLinkInserter(secIdx, pIdx)}
                          >
                            <Link2 size={12} color="#818CF8" />
                            <Text style={[styles.formatBtnText, { color: '#A5B4FC' }]}>Add Link</Text>
                          </TouchableOpacity>
                          {sec.paragraphs.length > 1 && (
                            <TouchableOpacity
                              style={styles.removeTinyBtn}
                              onPress={() => removeParagraph(secIdx, pIdx)}
                            >
                              <X size={13} color="#F87171" />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                      {linkTarget?.secIdx === secIdx && linkTarget?.pIdx === pIdx && (
                        <View style={styles.linkInserterBox}>
                          <Text style={styles.linkInserterTitle}>
                            Attach Page Link or Backlink (`[Text](URL)`)
                          </Text>
                          <View style={styles.linkInputsRow}>
                            <TextInput
                              style={[styles.textInput, { flex: 1 }]}
                              placeholder="Anchor Text (e.g. Start Skill Exchange)"
                              placeholderTextColor="#64748B"
                              value={linkText}
                              onChangeText={setLinkText}
                            />
                            <TextInput
                              style={[styles.textInput, { flex: 1.3 }]}
                              placeholder="URL or Path (e.g. /swap or https://...)"
                              placeholderTextColor="#64748B"
                              value={linkUrl}
                              onChangeText={setLinkUrl}
                              autoCapitalize="none"
                            />
                          </View>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              {INTERNAL_PAGE_LINKS.map((item) => (
                                <TouchableOpacity
                                  key={item.url}
                                  style={styles.formatBtn}
                                  onPress={() => {
                                    setLinkUrl(item.url);
                                    if (!linkText.trim()) setLinkText(item.label);
                                  }}
                                >
                                  <Text style={styles.formatBtnText}>
                                    {item.label} ({item.url})
                                  </Text>
                                </TouchableOpacity>
                              ))}
                            </View>
                          </ScrollView>
                          <View style={styles.linkActionsRow}>
                            <TouchableOpacity
                              style={styles.smallAddBtn}
                              onPress={() => setLinkTarget(null)}
                            >
                              <Text style={[styles.smallAddBtnText, { color: '#94A3B8' }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.addSectionBtn, { paddingVertical: 6, paddingHorizontal: 12 }]}
                              onPress={insertLinkIntoParagraph}
                            >
                              <Link2 size={12} color="#FFFFFF" />
                              <Text style={styles.addSectionBtnText}>Insert Link</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                      <TextInput
                        style={[styles.textInput, styles.textAreaLarge]}
                        placeholder="Write paragraph text... Use **bold**, *light*, or [Link Text](/swap) for links."
                        placeholderTextColor="#64748B"
                        value={para}
                        onChangeText={(val) => updateParagraph(secIdx, pIdx, val)}
                        multiline
                        numberOfLines={4}
                      />
                    </View>
                  ))}
                </View>

                {/* Highlight Quote */}
                <View style={styles.fieldGroup}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Quote size={13} color="#818CF8" />
                    <Text style={[styles.fieldLabel, { marginBottom: 0 }]}>Highlight Quote (Optional)</Text>
                  </View>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Knowledge is the only currency that multiplies when you spend it."
                    placeholderTextColor="#64748B"
                    value={sec.quote || ''}
                    onChangeText={(val) => updateSectionField(secIdx, 'quote', val)}
                  />
                </View>

                {/* Key Points / Takeaways */}
                <View style={styles.fieldGroup}>
                  <View style={styles.subHeaderRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <ListChecks size={14} color="#10B981" />
                      <Text style={[styles.fieldLabel, { marginBottom: 0 }]}>Key Points / Takeaways</Text>
                    </View>
                    <TouchableOpacity style={styles.smallAddBtn} onPress={() => addKeyPoint(secIdx)}>
                      <Plus size={12} color="#10B981" />
                      <Text style={[styles.smallAddBtnText, { color: '#10B981' }]}>Add Key Point</Text>
                    </TouchableOpacity>
                  </View>

                  {(sec.keyTakeaways || []).length > 0 && (
                    <TextInput
                      style={[styles.textInput, { marginBottom: 8 }]}
                      placeholder="Box Title (default: Key Takeaways)"
                      placeholderTextColor="#64748B"
                      value={sec.keyPointsTitle || ''}
                      onChangeText={(val) => updateSectionField(secIdx, 'keyPointsTitle', val)}
                    />
                  )}

                  {(sec.keyTakeaways || []).map((kp, kIdx) => (
                    <View key={kIdx} style={styles.keyPointRow}>
                      <TextInput
                        style={[styles.textInput, { flex: 1 }]}
                        placeholder={`Key point ${kIdx + 1} (supports **bold** and *light*)`}
                        placeholderTextColor="#64748B"
                        value={kp}
                        onChangeText={(val) => updateKeyPoint(secIdx, kIdx, val)}
                      />
                      <TouchableOpacity
                        style={styles.removeTinyBtn}
                        onPress={() => removeKeyPoint(secIdx, kIdx)}
                      >
                        <X size={15} color="#F87171" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            ))}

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
              {!editingId && savedDraft ? (
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Text style={styles.draftSavedBadge}>Draft auto-saved ({savedDraft.updatedAt})</Text>
                  <TouchableOpacity onPress={handleStartFresh}>
                    <Text style={styles.draftClearLink}>Discard Draft &amp; Start Fresh</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.publishBtn, saving && { opacity: 0.7 }]}
                onPress={handleSaveBlog}
                disabled={saving}
                activeOpacity={0.88}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Check size={16} color="#FFFFFF" />
                )}
                <Text style={styles.publishBtnText}>
                  {saving
                    ? 'Publishing...'
                    : editingId
                    ? 'Save & Update Article'
                    : 'Publish Blog to Website'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
          )}
        </View>
      </Modal>

      {/* ============================================================= */}
      {/* POST-PUBLISH SEO & SCHEMA MODAL */}
      {/* ============================================================= */}
      <Modal
        visible={seoModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setSeoModalVisible(false)}
      >
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Sparkles size={20} color="#10B981" />
              <Text style={styles.modalTitle}>Published! Configure SEO &amp; Schema</Text>
            </View>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSeoModalVisible(false)}>
              <X size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formScroll} contentContainerStyle={styles.formContent}>
            <View style={styles.seoSuccessBanner}>
              <CheckCircle2 size={18} color="#10B981" />
              <Text style={styles.seoSuccessText}>
                Blog published! Customize Meta Title, Meta Description, Keywords (Tags), and JSON-LD Schema for{' '}
                {`https://leteski.com/blogs/${seoTargetPost?.slug || ''}`}
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>SEO Meta Title</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Meta Title"
                placeholderTextColor="#64748B"
                value={seoTitleInput}
                onChangeText={setSeoTitleInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>SEO Meta Description</Text>
              <TextInput
                style={[styles.textInput, styles.textAreaSmall]}
                placeholder="Meta Description"
                placeholderTextColor="#64748B"
                value={seoDescInput}
                onChangeText={setSeoDescInput}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>SEO Keywords (from Tags)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Skill Swap, Learning, Leteski"
                placeholderTextColor="#64748B"
                value={seoKeywordsInput}
                onChangeText={setSeoKeywordsInput}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Page JSON-LD Schema (application/ld+json)</Text>
              <TextInput
                style={[styles.textInput, { minHeight: 220, textAlignVertical: 'top', fontFamily: Platform.OS === 'web' ? 'monospace' : undefined }]}
                placeholder="Paste or edit JSON-LD schema..."
                placeholderTextColor="#64748B"
                value={seoSchemaInput}
                onChangeText={setSeoSchemaInput}
                multiline
                numberOfLines={10}
              />
            </View>

            <View style={styles.modalSubmitRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSeoModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Skip / Done</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.publishBtn, seoSaving && { opacity: 0.7 }]}
                onPress={handleSaveSeoAndSchema}
                disabled={seoSaving}
                activeOpacity={0.88}
              >
                {seoSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Check size={16} color="#FFFFFF" />
                )}
                <Text style={styles.publishBtnText}>
                  {seoSaving ? 'Saving...' : 'Save SEO & Schema'}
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
  modeToggleWrap: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 8,
    padding: 3,
    gap: 4,
  },
  modeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  modeToggleBtnActive: {
    backgroundColor: '#4F46E5',
  },
  modeToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  modeToggleTextActive: {
    color: '#FFFFFF',
  },
  cmsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
    marginBottom: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    flexWrap: 'wrap',
  },
  cmsHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  cmsHeaderSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  addSectionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addSectionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sectionCard: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  sectionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionCardBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#818CF8',
    backgroundColor: '#1E1B4B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  iconSmallBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  smallAddBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#818CF8',
  },
  paragraphBlock: {
    marginBottom: 10,
  },
  formatToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    flexWrap: 'wrap',
    gap: 6,
  },
  paraIndexText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  formatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  formatBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  removeTinyBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#450A0A',
    borderWidth: 1,
    borderColor: '#7F1D1D',
  },
  keyPointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  previewContainer: {
    padding: 20,
    alignItems: 'center',
  },
  previewPaper: {
    width: '100%',
    maxWidth: 780,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
  },
  previewCategory: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  previewTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 34,
    marginBottom: 8,
  },
  previewMeta: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 18,
  },
  previewCover: {
    width: '100%',
    height: 240,
    borderRadius: 12,
    marginBottom: 20,
  },
  previewLead: {
    fontSize: 17,
    fontWeight: '500',
    color: '#334155',
    lineHeight: 26,
    marginBottom: 22,
  },
  previewSection: {
    marginBottom: 22,
  },
  previewHeading: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    lineHeight: 28,
  },
  previewSubheading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 10,
    lineHeight: 24,
  },
  previewParagraph: {
    fontSize: 15.5,
    color: '#334155',
    lineHeight: 25,
  },
  previewQuoteBox: {
    borderLeftWidth: 4,
    borderLeftColor: '#4F46E5',
    paddingLeft: 16,
    paddingVertical: 10,
    marginVertical: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 4,
  },
  previewQuoteText: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#1E293B',
    lineHeight: 24,
  },
  previewTakeawaysCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
  },
  previewTakeawaysTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 10,
  },
  previewTakeawayRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  previewTakeawayText: {
    fontSize: 14,
    color: '#166534',
    lineHeight: 21,
  },
  sectionImagePreviewWrap: {
    height: 150,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#020617',
  },
  sectionImagePreview: {
    width: '100%',
    height: '100%',
  },
  previewSectionImage: {
    width: '100%',
    height: 220,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  previewImageCaption: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 6,
  },
  linkInserterBox: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#4F46E5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  linkInserterTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C7D2FE',
    marginBottom: 8,
  },
  linkInputsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  linkActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 18,
  },
  draftBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FDE68A',
  },
  draftBannerSub: {
    fontSize: 12,
    color: '#FCD34D',
    marginTop: 2,
  },
  draftResumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D97706',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  draftResumeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  draftDiscardBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  draftDiscardBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  draftSavedBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34D399',
  },
  draftClearLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F87171',
    textDecorationLine: 'underline',
  },
  seoSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  seoSuccessText: {
    flex: 1,
    fontSize: 12.5,
    color: '#A7F3D0',
    lineHeight: 18,
  },
});
