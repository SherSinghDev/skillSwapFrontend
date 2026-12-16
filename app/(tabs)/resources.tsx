import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BadgeCheck,
  CornerDownRight,
  Heart,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeTopInset } from '@/lib/safeArea';
import Colors from '@/constants/colors';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { useSocket } from '@/providers/socket';
import UserAvatar from '@/components/UserAvatar';
import { formatUsername } from '@/lib/username';
import { MAIN_CATEGORIES } from '@/constants/categories';

type PostType = 'question' | 'discussion' | 'tip' | 'resource';
type FilterType = 'all' | PostType;

const POST_TYPES: { key: PostType; label: string; color: string; bg: string }[] = [
  { key: 'question', label: 'Question', color: '#4F46E5', bg: '#EEF2FF' },
  { key: 'discussion', label: 'Discussion', color: '#0284C7', bg: '#E0F2FE' },
  { key: 'tip', label: 'Tip', color: '#059669', bg: '#ECFDF5' },
];

const FILTER_TABS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'All Posts' },
  { key: 'question', label: 'Questions' },
  { key: 'discussion', label: 'Discussions' },
  { key: 'tip', label: 'Tips' },
  { key: 'resource', label: 'Resources' },
];

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Just now';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function CommunityScreen() {
  const router = useRouter();
  const safeTopInset = useSafeTopInset();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const isDesktop = windowWidth >= 900;

  const { currentUser, allUsers } = useCurrentUser();
  const { socket } = useSocket();
  const myId = String(currentUser?.id || (currentUser as any)?._id || '');

  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Composer modal
  const [composerOpen, setComposerOpen] = useState(false);
  const [newPostType, setNewPostType] = useState<PostType>('question');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCategory, setNewCategory] = useState('General');
  const [posting, setPosting] = useState(false);

  // Expanded comments & active inputs per post/comment
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyingTo, setReplyingTo] = useState<{ postId: string; commentId: string } | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const fetchPosts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${url}/community`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.posts)) {
          setPosts(data.posts);
        }
      }
    } catch (e) {
      console.warn('[Community] fetchPosts error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  useEffect(() => {
    if (!socket) return;
    const handleCommunityUpdate = (payload: any) => {
      if (payload?.action === 'post_deleted' && payload?.postId) {
        setPosts((prev) => prev.filter((p) => String(p._id) !== String(payload.postId)));
        return;
      }
      if (payload?.post?._id) {
        setPosts((prev) => {
          const idx = prev.findIndex((p) => String(p._id) === String(payload.post._id));
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = payload.post;
            return copy;
          }
          return [payload.post, ...prev];
        });
      } else {
        fetchPosts(true);
      }
    };
    socket.on('community_updated', handleCommunityUpdate);
    return () => {
      socket.off('community_updated', handleCommunityUpdate);
    };
  }, [socket, fetchPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (activeFilter !== 'all' && p.postType !== activeFilter) return false;
      if (!q) return true;
      const authorName = formatUsername(p.authorId, allUsers).toLowerCase();
      return (
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.body || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        authorName.includes(q)
      );
    });
  }, [posts, activeFilter, searchQuery, allUsers]);

  const openUserProfile = (author: any) => {
    const uid = String(author?._id || author?.id || author || '');
    if (!uid) return;
    router.push(`/profile/${uid}` as any);
  };

  const formatAuthorLabel = (author: any) => {
    const handle = formatUsername(author, allUsers);
    const uid = String(author?._id || author?.id || author || '');
    return myId && uid === myId ? `${handle} (You)` : handle;
  };

  const isDemoOrGuest = !myId || myId === '1' || Boolean(currentUser?.isDemo) || !/^[a-f\d]{24}$/i.test(myId);

  const requireLogin = (action: string): boolean => {
    if (isDemoOrGuest) {
      if (Platform.OS === 'web') {
        if (window.confirm(`Please log in with a Leteski account to ${action}. Go to Login?`)) {
          router.push('/login' as any);
        }
      } else {
        Alert.alert('Login Required', `Please log in with a Leteski account to ${action}.`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => router.push('/login' as any) },
        ]);
      }
      return false;
    }
    return true;
  };

  const handleCreatePost = async () => {
    if (!requireLogin('create a post')) return;
    if (!newBody.trim()) {
      if (Platform.OS === 'web') window.alert('Please write something to post.');
      else Alert.alert('Required', 'Please write your question or post.');
      return;
    }
    setPosting(true);
    try {
      const res = await fetch(`${url}/community`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId: myId,
          postType: newPostType,
          title: newTitle.trim(),
          body: newBody.trim(),
          category: newCategory,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => [data.post, ...prev.filter((p) => String(p._id) !== String(data.post._id))]);
        setNewTitle('');
        setNewBody('');
        setComposerOpen(false);
      } else {
        Alert.alert('Error', data.message || 'Could not publish post.');
      }
    } catch {
      Alert.alert('Error', 'Network error while publishing.');
    } finally {
      setPosting(false);
    }
  };

  const handleTogglePostLike = async (postId: string) => {
    if (!requireLogin('like posts')) return;
    try {
      const res = await fetch(`${url}/community/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (String(p._id) === postId ? data.post : p)));
      }
    } catch {}
  };

  const handleSharePost = async (post: any) => {
    const postId = String(post._id);
    const baseOrigin =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://leteski.com';
    const postUrl = `${baseOrigin}/community/${postId}`;
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(postUrl);
        }
        window.alert('Post link copied to clipboard!');
      } else {
        await Share.share({ message: postUrl, url: postUrl });
      }
      const res = await fetch(`${url}/community/${postId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (String(p._id) === postId ? data.post : p)));
      }
    } catch {}
  };

  const handleDeletePost = async (postId: string) => {
    const doDelete = async () => {
      try {
        const res = await fetch(`${url}/community/${postId}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: myId }),
        });
        if (res.ok) {
          setPosts((prev) => prev.filter((p) => String(p._id) !== postId));
        }
      } catch {}
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this post?')) await doDelete();
    } else {
      Alert.alert('Delete Post', 'Are you sure you want to delete this post?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!requireLogin('comment')) return;
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    setSubmittingComment(true);
    try {
      const res = await fetch(`${url}/community/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorId: myId, body: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (String(p._id) === postId ? data.post : p)));
        setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
        setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleToggleCommentLike = async (postId: string, commentId: string) => {
    if (!requireLogin('like comments')) return;
    try {
      const res = await fetch(`${url}/community/${postId}/comments/${commentId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (String(p._id) === postId ? data.post : p)));
      }
    } catch {}
  };

  const handleAddReply = async (postId: string, commentId: string) => {
    if (!requireLogin('reply')) return;
    const text = replyDraft.trim();
    if (!text) return;
    setSubmittingComment(true);
    try {
      const res = await fetch(`${url}/community/${postId}/comments/${commentId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorId: myId, body: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (String(p._id) === postId ? data.post : p)));
        setReplyDraft('');
        setReplyingTo(null);
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleToggleReplyLike = async (postId: string, commentId: string, replyId: string) => {
    if (!requireLogin('like replies')) return;
    try {
      const res = await fetch(`${url}/community/${postId}/comments/${commentId}/replies/${replyId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => prev.map((p) => (String(p._id) === postId ? data.post : p)));
      }
    } catch {}
  };

  return (
    <View style={s.container}>
      {/* Top Header */}
      <LinearGradient
        colors={['#4F46E5', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.header, { paddingTop: safeTopInset + 10 }]}
      >
        <View style={[s.headerInner, isDesktop && { maxWidth: 820, width: '100%', alignSelf: 'center' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, isSmallScreen && { fontSize: 20 }]}>Community</Text>
            <Text style={[s.headerSub, isSmallScreen && { fontSize: 12 }]}>
              Ask questions, share insights &amp; connect with learners and teachers
            </Text>
          </View>
          {!myId ? (
            <TouchableOpacity
              style={s.newPostBtn}
              onPress={() => router.push('/login' as any)}
              activeOpacity={0.85}
            >
              <Text style={s.newPostBtnText}>Log In</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={s.newPostBtn}
              onPress={() => {
                if (requireLogin('create a post')) setComposerOpen(true);
              }}
              activeOpacity={0.85}
            >
              <Plus size={16} color="#4F46E5" />
              <Text style={s.newPostBtnText}>Ask / Post</Text>
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* Main Scroll Feed */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          s.feedContent,
          isDesktop && { maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchPosts(true);
            }}
          />
        }
      >
        {/* Quick Composer Bar */}
        <TouchableOpacity
          style={s.quickComposer}
          onPress={() => {
            if (requireLogin('create a post')) setComposerOpen(true);
          }}
          activeOpacity={0.85}
        >
          <UserAvatar uri={currentUser?.avatarUrl} style={{ width: 38, height: 38, borderRadius: 19 }} />
          <View style={s.quickComposerInput}>
            <Text style={s.quickComposerPlaceholder}>
              Ask a question or share a tip with the community...
            </Text>
          </View>
          <View style={s.quickComposerBadge}>
            <Sparkles size={14} color="#4F46E5" />
          </View>
        </TouchableOpacity>

        {/* Search + Filter Bar */}
        <View style={{ gap: 10 }}>
          <View style={s.searchBox}>
            <Search size={16} color="#94A3B8" />
            <TextInput
              style={s.searchInput}
              placeholder="Search questions, topics, or @username..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[s.filterChip, active && s.filterChipActive]}
                  onPress={() => {
                    if (tab.key === 'resource') {
                      router.push('/resources-library' as any);
                      return;
                    }
                    setActiveFilter(tab.key);
                  }}
                >
                  <Text style={[s.filterChipText, active && s.filterChipTextActive]}>{tab.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Feed Posts */}
        {loading ? (
          <View style={{ paddingVertical: 48, alignItems: 'center', gap: 10 }}>
            <ActivityIndicator size="large" color="#4F46E5" />
            <Text style={{ fontSize: 13.5, color: '#64748B', fontWeight: '600' }}>Loading community posts...</Text>
          </View>
        ) : filteredPosts.length === 0 ? (
          <View style={s.emptyCard}>
            <MessageSquare size={34} color="#94A3B8" />
            <Text style={s.emptyTitle}>No posts yet</Text>
            <Text style={s.emptySub}>
              Be the first to ask a question or start a discussion!
            </Text>
            <TouchableOpacity
              style={s.emptyBtn}
              onPress={() => {
                if (requireLogin('create a post')) setComposerOpen(true);
              }}
            >
              <Text style={s.emptyBtnText}>Create First Post</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredPosts.map((post) => {
            const postId = String(post._id);
            const typeMeta = POST_TYPES.find((t) => t.key === post.postType) || POST_TYPES[1];
            const likesArr: any[] = Array.isArray(post.likes) ? post.likes : [];
            const isLiked = Boolean(myId && likesArr.some((id) => String(id) === myId));
            const commentsArr: any[] = Array.isArray(post.comments) ? post.comments : [];
            const totalDiscussionCount = commentsArr.reduce(
              (acc, c) => acc + 1 + (Array.isArray(c.replies) ? c.replies.length : 0),
              0
            );
            const isExpanded = Boolean(expandedPosts[postId]);
            const authorObj = post.authorId || {};
            const authorIdStr = String(authorObj._id || authorObj.id || post.authorId || '');
            const isOwnPost = Boolean(myId && authorIdStr === myId);

            return (
              <View key={postId} style={s.postCard}>
                {/* Post Header */}
                <View style={s.postHeader}>
                  <TouchableOpacity
                    style={s.authorRow}
                    onPress={() => openUserProfile(authorObj)}
                    activeOpacity={0.75}
                  >
                    <UserAvatar uri={authorObj.avatarUrl} style={{ width: 42, height: 42, borderRadius: 21 }} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Text style={s.authorHandle}>{formatAuthorLabel(authorObj)}</Text>
                        {authorObj.isVerified && <BadgeCheck size={14} color="#4F46E5" />}
                      </View>
                      <Text style={s.postMeta}>
                        {formatRelativeTime(post.createdAt)} • {post.category || 'General'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[s.typeBadge, { backgroundColor: typeMeta.bg }]}>
                      <Text style={[s.typeBadgeText, { color: typeMeta.color }]}>{typeMeta.label}</Text>
                    </View>
                    {isOwnPost && (
                      <TouchableOpacity onPress={() => handleDeletePost(postId)} style={{ padding: 4 }}>
                        <Trash2 size={15} color="#94A3B8" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Post Content (click to open dedicated Post Details page) */}
                <TouchableOpacity
                  onPress={() => router.push(`/community/${postId}` as any)}
                  activeOpacity={0.85}
                  style={{ gap: 6 }}
                >
                  {!!post.title && <Text style={s.postTitle}>{post.title}</Text>}
                  <Text style={s.postBody}>{post.body}</Text>
                </TouchableOpacity>

                {/* Action Bar: Like, Comment, Share */}
                <View style={s.actionsBar}>
                  <TouchableOpacity
                    style={[s.actionBtn, isLiked && s.actionBtnActive]}
                    onPress={() => handleTogglePostLike(postId)}
                    activeOpacity={0.75}
                  >
                    <Heart
                      size={16}
                      color={isLiked ? '#E11D48' : '#64748B'}
                      fill={isLiked ? '#E11D48' : 'none'}
                    />
                    <Text style={[s.actionText, isLiked && { color: '#E11D48', fontWeight: '700' }]}>
                      {likesArr.length} {likesArr.length === 1 ? 'Like' : 'Likes'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[s.actionBtn, isExpanded && { backgroundColor: '#EEF2FF' }]}
                    onPress={() =>
                      setExpandedPosts((prev) => ({ ...prev, [postId]: !prev[postId] }))
                    }
                    activeOpacity={0.75}
                  >
                    <MessageCircle size={16} color={isExpanded ? '#4F46E5' : '#64748B'} />
                    <Text style={[s.actionText, isExpanded && { color: '#4F46E5', fontWeight: '700' }]}>
                      {totalDiscussionCount} {totalDiscussionCount === 1 ? 'Comment' : 'Comments'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.actionBtn}
                    onPress={() => handleSharePost(post)}
                    activeOpacity={0.75}
                  >
                    <Share2 size={16} color="#64748B" />
                    <Text style={s.actionText}>
                      Share{post.sharesCount > 0 ? ` (${post.sharesCount})` : ''}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Connected Comments & Nested Replies Section */}
                {isExpanded && (
                  <View style={s.commentsSection}>
                    {/* Add Comment Input */}
                    <View style={s.commentInputRow}>
                      <UserAvatar uri={currentUser?.avatarUrl} style={{ width: 30, height: 30, borderRadius: 15 }} />
                      <TextInput
                        style={s.commentInput}
                        placeholder="Write a comment or answer..."
                        placeholderTextColor="#94A3B8"
                        value={commentDrafts[postId] || ''}
                        onChangeText={(t) => setCommentDrafts((prev) => ({ ...prev, [postId]: t }))}
                        multiline
                      />
                      <TouchableOpacity
                        style={s.sendBtn}
                        onPress={() => handleAddComment(postId)}
                        disabled={submittingComment}
                      >
                        <Send size={15} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>

                    {commentsArr.length === 0 ? (
                      <Text style={{ fontSize: 12.5, color: '#94A3B8', textAlign: 'center', paddingVertical: 8 }}>
                        No comments yet. Start the conversation!
                      </Text>
                    ) : (
                      <View style={{ gap: 12 }}>
                        {commentsArr.map((comment) => {
                          const commentId = String(comment._id);
                          const cAuthor = comment.authorId || {};
                          const cLikes: any[] = Array.isArray(comment.likes) ? comment.likes : [];
                          const cLiked = Boolean(myId && cLikes.some((id) => String(id) === myId));
                          const replies: any[] = Array.isArray(comment.replies) ? comment.replies : [];
                          const isReplyingHere =
                            replyingTo?.postId === postId && replyingTo?.commentId === commentId;

                          return (
                            <View key={commentId} style={s.commentThreadBlock}>
                              {/* Parent Comment */}
                              <View style={s.commentCard}>
                                <TouchableOpacity onPress={() => openUserProfile(cAuthor)} activeOpacity={0.75}>
                                  <UserAvatar uri={cAuthor.avatarUrl} style={{ width: 32, height: 32, borderRadius: 16 }} />
                                </TouchableOpacity>
                                <View style={{ flex: 1, gap: 4 }}>
                                  <View style={s.commentBubble}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                      <TouchableOpacity
                                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                                        onPress={() => openUserProfile(cAuthor)}
                                      >
                                        <Text style={s.commentAuthor}>{formatAuthorLabel(cAuthor)}</Text>
                                        {cAuthor.isVerified && <BadgeCheck size={12} color="#4F46E5" />}
                                      </TouchableOpacity>
                                      <Text style={s.commentTime}>{formatRelativeTime(comment.createdAt)}</Text>
                                    </View>
                                    <Text style={s.commentBody}>{comment.body}</Text>
                                  </View>

                                  {/* Comment Actions: Like + Reply */}
                                  <View style={s.commentActions}>
                                    <TouchableOpacity
                                      style={s.miniActionBtn}
                                      onPress={() => handleToggleCommentLike(postId, commentId)}
                                    >
                                      <Heart
                                        size={13}
                                        color={cLiked ? '#E11D48' : '#64748B'}
                                        fill={cLiked ? '#E11D48' : 'none'}
                                      />
                                      <Text style={[s.miniActionText, cLiked && { color: '#E11D48', fontWeight: '700' }]}>
                                        {cLikes.length > 0 ? `${cLikes.length} Like${cLikes.length === 1 ? '' : 's'}` : 'Like'}
                                      </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                      style={s.miniActionBtn}
                                      onPress={() => {
                                        if (!requireLogin('reply')) return;
                                        setReplyingTo(isReplyingHere ? null : { postId, commentId });
                                        setReplyDraft('');
                                      }}
                                    >
                                      <CornerDownRight size={13} color="#4F46E5" />
                                      <Text style={[s.miniActionText, { color: '#4F46E5', fontWeight: '600' }]}>Reply</Text>
                                    </TouchableOpacity>
                                  </View>

                                  {/* Inline Reply Input */}
                                  {isReplyingHere && (
                                    <View style={s.replyInputRow}>
                                      <TextInput
                                        style={s.replyInput}
                                        placeholder={`Reply to ${formatUsername(cAuthor, allUsers)}...`}
                                        placeholderTextColor="#94A3B8"
                                        value={replyDraft}
                                        onChangeText={setReplyDraft}
                                        autoFocus
                                      />
                                      <TouchableOpacity
                                        style={s.sendBtnSmall}
                                        onPress={() => handleAddReply(postId, commentId)}
                                        disabled={submittingComment}
                                      >
                                        <Send size={13} color="#FFFFFF" />
                                      </TouchableOpacity>
                                    </View>
                                  )}
                                </View>
                              </View>

                              {/* Connected Nested Replies Thread */}
                              {replies.length > 0 && (
                                <View style={s.repliesThread}>
                                  {replies.map((reply) => {
                                    const replyId = String(reply._id);
                                    const rAuthor = reply.authorId || {};
                                    const rLikes: any[] = Array.isArray(reply.likes) ? reply.likes : [];
                                    const rLiked = Boolean(myId && rLikes.some((id) => String(id) === myId));

                                    return (
                                      <View key={replyId} style={s.replyItem}>
                                        <TouchableOpacity onPress={() => openUserProfile(rAuthor)} activeOpacity={0.75}>
                                          <UserAvatar uri={rAuthor.avatarUrl} style={{ width: 26, height: 26, borderRadius: 13 }} />
                                        </TouchableOpacity>
                                        <View style={{ flex: 1, gap: 3 }}>
                                          <View style={s.replyBubble}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                              <TouchableOpacity
                                                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                                                onPress={() => openUserProfile(rAuthor)}
                                              >
                                                <Text style={s.replyAuthor}>{formatAuthorLabel(rAuthor)}</Text>
                                                {rAuthor.isVerified && <BadgeCheck size={11} color="#4F46E5" />}
                                              </TouchableOpacity>
                                              <Text style={s.commentTime}>{formatRelativeTime(reply.createdAt)}</Text>
                                            </View>
                                            <Text style={s.replyBody}>{reply.body}</Text>
                                          </View>
                                          <View style={s.commentActions}>
                                            <TouchableOpacity
                                              style={s.miniActionBtn}
                                              onPress={() => handleToggleReplyLike(postId, commentId, replyId)}
                                            >
                                              <Heart
                                                size={12}
                                                color={rLiked ? '#E11D48' : '#64748B'}
                                                fill={rLiked ? '#E11D48' : 'none'}
                                              />
                                              <Text style={[s.miniActionText, rLiked && { color: '#E11D48', fontWeight: '700' }]}>
                                                {rLikes.length > 0 ? `${rLikes.length} Like${rLikes.length === 1 ? '' : 's'}` : 'Like'}
                                              </Text>
                                            </TouchableOpacity>
                                          </View>
                                        </View>
                                      </View>
                                    );
                                  })}
                                </View>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create Post / Question Modal */}
      <Modal visible={composerOpen} transparent animationType="fade">
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Create Community Post</Text>
              <TouchableOpacity onPress={() => setComposerOpen(false)} style={{ padding: 4 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={s.fieldLabel}>Post Type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {POST_TYPES.map((t) => {
                const selected = newPostType === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[
                      s.typeSelectChip,
                      selected && { backgroundColor: t.color, borderColor: t.color },
                    ]}
                    onPress={() => setNewPostType(t.key)}
                  >
                    <Text style={[s.typeSelectText, selected && { color: '#FFFFFF' }]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={s.fieldLabel}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['General', ...MAIN_CATEGORIES].map((cat) => {
                const selected = newCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[s.catChip, selected && s.catChipActive]}
                    onPress={() => setNewCategory(cat)}
                  >
                    <Text style={[s.catChipText, selected && s.catChipTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={s.fieldLabel}>Title / Question Headline (Optional)</Text>
            <TextInput
              style={s.modalInput}
              placeholder="e.g. How do I structure a beginner React class?"
              placeholderTextColor="#94A3B8"
              value={newTitle}
              onChangeText={setNewTitle}
              maxLength={120}
            />

            <Text style={s.fieldLabel}>Details *</Text>
            <TextInput
              style={[s.modalInput, { minHeight: 110, textAlignVertical: 'top' }]}
              placeholder="Write your question, insight, or discussion..."
              placeholderTextColor="#94A3B8"
              value={newBody}
              onChangeText={setNewBody}
              multiline
            />

            <TouchableOpacity
              style={[s.publishBtn, posting && { opacity: 0.7 }]}
              onPress={handleCreatePost}
              disabled={posting}
            >
              {posting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={s.publishBtnText}>Publish to Community</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 18, paddingBottom: 14 },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  newPostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  newPostBtnText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  feedContent: { padding: 14, gap: 14, paddingBottom: 48 },
  quickComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickComposerInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  quickComposerPlaceholder: { fontSize: 13, color: '#64748B' },
  quickComposerBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0F172A' },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  filterChipText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  emptyBtn: {
    marginTop: 8,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  emptyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  postCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  postHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  authorHandle: { fontSize: 14.5, fontWeight: '700', color: '#0F172A' },
  postMeta: { fontSize: 12, color: '#64748B' },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  typeBadgeText: { fontSize: 11, fontWeight: '700' },
  postTitle: { fontSize: 16.5, fontWeight: '800', color: '#0F172A', lineHeight: 22 },
  postBody: { fontSize: 14, color: '#334155', lineHeight: 21 },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 2,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  actionBtnActive: { backgroundColor: '#FFF1F2' },
  actionText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  commentsSection: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
    gap: 12,
  },
  commentInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    maxHeight: 80,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentThreadBlock: { gap: 8 },
  commentCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  commentBubble: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  commentAuthor: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  commentTime: { fontSize: 11, color: '#94A3B8' },
  commentBody: { fontSize: 13.5, color: '#334155', lineHeight: 19 },
  commentActions: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 4 },
  miniActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  miniActionText: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  replyInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  replyInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12.5,
    color: '#0F172A',
  },
  sendBtnSmall: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repliesThread: {
    marginLeft: 16,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#CBD5E1',
    gap: 8,
  },
  replyItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  replyBubble: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 9,
    gap: 2,
  },
  replyAuthor: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  replyBody: { fontSize: 13, color: '#334155', lineHeight: 18 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    gap: 10,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#475569', marginTop: 4 },
  typeSelectChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  typeSelectText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  catChipActive: { backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#4F46E5' },
  catChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  catChipTextActive: { color: '#4F46E5' },
  modalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  publishBtn: {
    marginTop: 6,
    backgroundColor: '#4F46E5',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  publishBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
});
