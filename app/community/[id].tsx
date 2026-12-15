import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  BadgeCheck,
  CornerDownRight,
  Heart,
  MessageCircle,
  Send,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { useSafeTopInset } from '@/lib/safeArea';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { useSocket } from '@/providers/socket';
import UserAvatar from '@/components/UserAvatar';
import { formatUsername } from '@/lib/username';

type PostType = 'question' | 'discussion' | 'tip' | 'resource';

const POST_TYPES: { key: PostType; label: string; color: string; bg: string }[] = [
  { key: 'question', label: 'Question', color: '#4F46E5', bg: '#EEF2FF' },
  { key: 'discussion', label: 'Discussion', color: '#0284C7', bg: '#E0F2FE' },
  { key: 'tip', label: 'Tip', color: '#059669', bg: '#ECFDF5' },
  { key: 'resource', label: 'Resource', color: '#D97706', bg: '#FEF3C7' },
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

export default function CommunityPostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = String(id || '');
  const router = useRouter();
  const safeTopInset = useSafeTopInset();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 900;

  const { currentUser, allUsers } = useCurrentUser();
  const { socket } = useSocket();
  const myId = String(currentUser?.id || (currentUser as any)?._id || '');

  const [post, setPost] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [replyingCommentId, setReplyingCommentId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPost = useCallback(async (silent = false) => {
    if (!postId) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${url}/community/${postId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.post) setPost(data.post);
      } else {
        setPost(null);
      }
    } catch {} finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [postId]);

  useEffect(() => {
    fetchPost();
  }, [fetchPost]);

  useEffect(() => {
    if (!socket || !postId) return;
    const handleUpdate = (payload: any) => {
      if (String(payload?.postId || '') !== postId) return;
      if (payload?.action === 'post_deleted') {
        setPost(null);
        return;
      }
      if (payload?.post?._id) {
        setPost(payload.post);
      } else {
        fetchPost(true);
      }
    };
    socket.on('community_updated', handleUpdate);
    return () => {
      socket.off('community_updated', handleUpdate);
    };
  }, [socket, postId, fetchPost]);

  const openUserProfile = (author: any) => {
    const uid = String(author?._id || author?.id || author || '');
    if (!uid) return;
    router.push(`/profile/${uid}` as any);
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/resources' as any);
    }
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

  const handleTogglePostLike = async () => {
    if (!requireLogin('like posts') || !postId) return;
    try {
      const res = await fetch(`${url}/community/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) setPost(data.post);
    } catch {}
  };

  const handleSharePost = async () => {
    if (!post) return;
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
      if (res.ok && data.post) setPost(data.post);
    } catch {}
  };

  const handleDeletePost = async () => {
    const doDelete = async () => {
      try {
        const res = await fetch(`${url}/community/${postId}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: myId }),
        });
        if (res.ok) handleGoBack();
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

  const handleAddComment = async () => {
    if (!requireLogin('comment') || !commentText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${url}/community/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorId: myId, body: commentText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPost(data.post);
        setCommentText('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCommentLike = async (commentId: string) => {
    if (!requireLogin('like comments')) return;
    try {
      const res = await fetch(`${url}/community/${postId}/comments/${commentId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) setPost(data.post);
    } catch {}
  };

  const handleAddReply = async (commentId: string) => {
    if (!requireLogin('reply') || !replyText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${url}/community/${postId}/comments/${commentId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorId: myId, body: replyText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPost(data.post);
        setReplyText('');
        setReplyingCommentId(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleReplyLike = async (commentId: string, replyId: string) => {
    if (!requireLogin('like replies')) return;
    try {
      const res = await fetch(`${url}/community/${postId}/comments/${commentId}/replies/${replyId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: myId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) setPost(data.post);
    } catch {}
  };

  return (
    <View style={s.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient
        colors={['#4F46E5', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.header, { paddingTop: safeTopInset + 10 }]}
      >
        <View style={[s.headerInner, isDesktop && { maxWidth: 820, width: '100%', alignSelf: 'center' }]}>
          <TouchableOpacity onPress={handleGoBack} style={s.backBtn}>
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { flex: 1 }]}>Post Details</Text>
          {!myId && (
            <TouchableOpacity
              style={{ backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 }}
              onPress={() => router.push('/login' as any)}
              activeOpacity={0.85}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F46E5' }}>Log In</Text>
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          s.content,
          isDesktop && { maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchPost(true);
            }}
          />
        }
      >
        {loading ? (
          <View style={{ paddingVertical: 60, alignItems: 'center', gap: 10 }}>
            <ActivityIndicator size="large" color="#4F46E5" />
            <Text style={{ fontSize: 13.5, color: '#64748B', fontWeight: '600' }}>Loading post...</Text>
          </View>
        ) : !post ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyTitle}>Post not found</Text>
            <Text style={s.emptySub}>This post may have been deleted.</Text>
            <TouchableOpacity style={s.emptyBtn} onPress={handleGoBack}>
              <Text style={s.emptyBtnText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        ) : (
          (() => {
            const typeMeta = POST_TYPES.find((t) => t.key === post.postType) || POST_TYPES[1];
            const likesArr: any[] = Array.isArray(post.likes) ? post.likes : [];
            const isLiked = Boolean(myId && likesArr.some((uid) => String(uid) === myId));
            const commentsArr: any[] = Array.isArray(post.comments) ? post.comments : [];
            const totalDiscussionCount = commentsArr.reduce(
              (acc, c) => acc + 1 + (Array.isArray(c.replies) ? c.replies.length : 0),
              0
            );
            const authorObj = post.authorId || {};
            const authorIdStr = String(authorObj._id || authorObj.id || post.authorId || '');
            const isOwnPost = Boolean(myId && authorIdStr === myId);

            return (
              <View style={{ gap: 14 }}>
                {/* Main Post Card */}
                <View style={s.postCard}>
                  <View style={s.postHeader}>
                    <TouchableOpacity
                      style={s.authorRow}
                      onPress={() => openUserProfile(authorObj)}
                      activeOpacity={0.75}
                    >
                      <UserAvatar uri={authorObj.avatarUrl} style={{ width: 46, height: 46, borderRadius: 23 }} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Text style={s.authorHandle}>{formatAuthorLabel(authorObj)}</Text>
                          {authorObj.isVerified && <BadgeCheck size={15} color="#4F46E5" />}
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
                        <TouchableOpacity onPress={handleDeletePost} style={{ padding: 4 }}>
                          <Trash2 size={16} color="#94A3B8" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {!!post.title && <Text style={s.postTitle}>{post.title}</Text>}
                  <Text style={s.postBody}>{post.body}</Text>

                  <View style={s.actionsBar}>
                    <TouchableOpacity
                      style={[s.actionBtn, isLiked && s.actionBtnActive]}
                      onPress={handleTogglePostLike}
                      activeOpacity={0.75}
                    >
                      <Heart
                        size={17}
                        color={isLiked ? '#E11D48' : '#64748B'}
                        fill={isLiked ? '#E11D48' : 'none'}
                      />
                      <Text style={[s.actionText, isLiked && { color: '#E11D48', fontWeight: '700' }]}>
                        {likesArr.length} {likesArr.length === 1 ? 'Like' : 'Likes'}
                      </Text>
                    </TouchableOpacity>

                    <View style={[s.actionBtn, { backgroundColor: '#EEF2FF' }]}>
                      <MessageCircle size={17} color="#4F46E5" />
                      <Text style={[s.actionText, { color: '#4F46E5', fontWeight: '700' }]}>
                        {totalDiscussionCount} {totalDiscussionCount === 1 ? 'Comment' : 'Comments'}
                      </Text>
                    </View>

                    <TouchableOpacity style={s.actionBtn} onPress={handleSharePost} activeOpacity={0.75}>
                      <Share2 size={17} color="#64748B" />
                      <Text style={s.actionText}>
                        Share{post.sharesCount > 0 ? ` (${post.sharesCount})` : ''}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Comments & Connected Replies Card */}
                <View style={s.commentsCard}>
                  <Text style={s.commentsHeading}>
                    Discussion ({totalDiscussionCount})
                  </Text>

                  <View style={s.commentInputRow}>
                    <UserAvatar uri={currentUser?.avatarUrl} style={{ width: 34, height: 34, borderRadius: 17 }} />
                    <TextInput
                      style={s.commentInput}
                      placeholder="Write a comment or answer..."
                      placeholderTextColor="#94A3B8"
                      value={commentText}
                      onChangeText={setCommentText}
                      multiline
                    />
                    <TouchableOpacity
                      style={s.sendBtn}
                      onPress={handleAddComment}
                      disabled={submitting}
                    >
                      <Send size={15} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>

                  {commentsArr.length === 0 ? (
                    <Text style={{ fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingVertical: 16 }}>
                      No comments yet. Be the first to reply!
                    </Text>
                  ) : (
                    <View style={{ gap: 14 }}>
                      {commentsArr.map((comment) => {
                        const commentId = String(comment._id);
                        const cAuthor = comment.authorId || {};
                        const cLikes: any[] = Array.isArray(comment.likes) ? comment.likes : [];
                        const cLiked = Boolean(myId && cLikes.some((uid) => String(uid) === myId));
                        const replies: any[] = Array.isArray(comment.replies) ? comment.replies : [];
                        const isReplyingHere = replyingCommentId === commentId;

                        return (
                          <View key={commentId} style={s.commentThreadBlock}>
                            <View style={s.commentCard}>
                              <TouchableOpacity onPress={() => openUserProfile(cAuthor)} activeOpacity={0.75}>
                                <UserAvatar uri={cAuthor.avatarUrl} style={{ width: 34, height: 34, borderRadius: 17 }} />
                              </TouchableOpacity>
                              <View style={{ flex: 1, gap: 5 }}>
                                <View style={s.commentBubble}>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                    <TouchableOpacity
                                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                                      onPress={() => openUserProfile(cAuthor)}
                                    >
                                      <Text style={s.commentAuthor}>{formatAuthorLabel(cAuthor)}</Text>
                                      {cAuthor.isVerified && <BadgeCheck size={13} color="#4F46E5" />}
                                    </TouchableOpacity>
                                    <Text style={s.commentTime}>{formatRelativeTime(comment.createdAt)}</Text>
                                  </View>
                                  <Text style={s.commentBody}>{comment.body}</Text>
                                </View>

                                <View style={s.commentActions}>
                                  <TouchableOpacity
                                    style={s.miniActionBtn}
                                    onPress={() => handleToggleCommentLike(commentId)}
                                  >
                                    <Heart
                                      size={14}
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
                                      setReplyingCommentId(isReplyingHere ? null : commentId);
                                      setReplyText('');
                                    }}
                                  >
                                    <CornerDownRight size={14} color="#4F46E5" />
                                    <Text style={[s.miniActionText, { color: '#4F46E5', fontWeight: '600' }]}>Reply</Text>
                                  </TouchableOpacity>
                                </View>

                                {isReplyingHere && (
                                  <View style={s.replyInputRow}>
                                    <TextInput
                                      style={s.replyInput}
                                      placeholder={`Reply to ${formatUsername(cAuthor, allUsers)}...`}
                                      placeholderTextColor="#94A3B8"
                                      value={replyText}
                                      onChangeText={setReplyText}
                                      autoFocus
                                    />
                                    <TouchableOpacity
                                      style={s.sendBtnSmall}
                                      onPress={() => handleAddReply(commentId)}
                                      disabled={submitting}
                                    >
                                      <Send size={13} color="#FFFFFF" />
                                    </TouchableOpacity>
                                  </View>
                                )}
                              </View>
                            </View>

                            {replies.length > 0 && (
                              <View style={s.repliesThread}>
                                {replies.map((reply) => {
                                  const replyId = String(reply._id);
                                  const rAuthor = reply.authorId || {};
                                  const rLikes: any[] = Array.isArray(reply.likes) ? reply.likes : [];
                                  const rLiked = Boolean(myId && rLikes.some((uid) => String(uid) === myId));

                                  return (
                                    <View key={replyId} style={s.replyItem}>
                                      <TouchableOpacity onPress={() => openUserProfile(rAuthor)} activeOpacity={0.75}>
                                        <UserAvatar uri={rAuthor.avatarUrl} style={{ width: 28, height: 28, borderRadius: 14 }} />
                                      </TouchableOpacity>
                                      <View style={{ flex: 1, gap: 4 }}>
                                        <View style={s.replyBubble}>
                                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                            <TouchableOpacity
                                              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                                              onPress={() => openUserProfile(rAuthor)}
                                            >
                                              <Text style={s.replyAuthor}>{formatAuthorLabel(rAuthor)}</Text>
                                              {rAuthor.isVerified && <BadgeCheck size={12} color="#4F46E5" />}
                                            </TouchableOpacity>
                                            <Text style={s.commentTime}>{formatRelativeTime(reply.createdAt)}</Text>
                                          </View>
                                          <Text style={s.replyBody}>{reply.body}</Text>
                                        </View>
                                        <View style={s.commentActions}>
                                          <TouchableOpacity
                                            style={s.miniActionBtn}
                                            onPress={() => handleToggleReplyLike(commentId, replyId)}
                                          >
                                            <Heart
                                              size={13}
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
              </View>
            );
          })()
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingBottom: 14 },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  content: { padding: 14, paddingBottom: 48 },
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
  emptySub: { fontSize: 13, color: '#64748B' },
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
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  postHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  authorHandle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  postMeta: { fontSize: 12, color: '#64748B' },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  typeBadgeText: { fontSize: 11, fontWeight: '700' },
  postTitle: { fontSize: 18.5, fontWeight: '800', color: '#0F172A', lineHeight: 25 },
  postBody: { fontSize: 15, color: '#334155', lineHeight: 23 },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
    marginTop: 2,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  actionBtnActive: { backgroundColor: '#FFF1F2' },
  actionText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  commentsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  commentsHeading: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  commentInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0F172A',
    maxHeight: 90,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentThreadBlock: { gap: 8 },
  commentCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  commentBubble: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  commentAuthor: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  commentTime: { fontSize: 11, color: '#94A3B8' },
  commentBody: { fontSize: 14, color: '#334155', lineHeight: 20 },
  commentActions: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 4 },
  miniActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  miniActionText: { fontSize: 12.5, color: '#64748B', fontWeight: '500' },
  replyInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  replyInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: '#0F172A',
  },
  sendBtnSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repliesThread: {
    marginLeft: 18,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: '#CBD5E1',
    gap: 8,
  },
  replyItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  replyBubble: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  replyAuthor: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  replyBody: { fontSize: 13.5, color: '#334155', lineHeight: 19 },
});
