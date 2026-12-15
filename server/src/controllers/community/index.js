const express = require('express');
const mongoose = require('mongoose');
const CommunityPost = require('../../models/CommunityPost');
const User = require('../../models/User');
const { broadcastEvent, emitToUser } = require('../../socket');

const router = express.Router();

const POPULATE_PATHS = [
  { path: 'authorId', select: 'name username avatarUrl isVerified' },
  { path: 'comments.authorId', select: 'name username avatarUrl isVerified' },
  { path: 'comments.replies.authorId', select: 'name username avatarUrl isVerified' },
];

async function loadPopulatedPost(postId) {
  return CommunityPost.findById(postId).populate(POPULATE_PATHS).lean();
}

async function verifyRealUser(userId) {
  const uid = String(userId || '');
  if (!uid || uid === '1' || !mongoose.Types.ObjectId.isValid(uid)) {
    return null;
  }
  const user = await User.findById(uid).select('_id banStatus username name').lean();
  if (!user || (user.banStatus && user.banStatus !== 'active')) {
    return null;
  }
  return user;
}

function getActorHandle(user) {
  if (!user) return 'Someone';
  if (user.username) return `@${String(user.username).replace(/^@/, '')}`;
  if (user.name) return `@${String(user.name).trim().toLowerCase().replace(/\s+/g, '')}`;
  return 'Someone';
}

function toggleObjectId(arr, userId) {
  const uid = String(userId);
  const exists = arr.some((id) => String(id) === uid);
  if (exists) {
    return arr.filter((id) => String(id) !== uid);
  }
  return [...arr, new mongoose.Types.ObjectId(uid)];
}

// GET /community — List posts with populated authors, comments & nested replies
router.get('/', async (req, res) => {
  try {
    const { postType, category, q } = req.query;
    const filter = {};
    if (postType && postType !== 'all') {
      filter.postType = String(postType);
    }
    if (category && category !== 'All') {
      filter.category = String(category);
    }
    if (q && String(q).trim()) {
      const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { body: rx }, { category: rx }, { tags: rx }];
    }

    const posts = await CommunityPost.find(filter)
      .populate(POPULATE_PATHS)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({ success: true, posts });
  } catch (err) {
    console.error('[GET /community error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to load community posts' });
  }
});

// GET /community/:id — Get single post with populated authors, comments & nested replies
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'Invalid post ID' });
    }
    const post = await loadPopulatedPost(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    return res.json({ success: true, post });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to load post' });
  }
});

// POST /community — Create a new post or question
router.post('/', async (req, res) => {
  try {
    const { authorId, postType, title, body, category, tags } = req.body;
    const realUser = await verifyRealUser(authorId);
    if (!realUser) {
      return res.status(401).json({ success: false, message: 'Real user login is required to create posts' });
    }
    if (!body || !String(body).trim()) {
      return res.status(400).json({ success: false, message: 'Post content is required' });
    }

    const created = await CommunityPost.create({
      authorId: new mongoose.Types.ObjectId(String(authorId)),
      postType: ['question', 'discussion', 'tip', 'resource'].includes(postType) ? postType : 'discussion',
      title: title ? String(title).trim() : '',
      body: String(body).trim(),
      category: category ? String(category).trim() : 'General',
      tags: Array.isArray(tags) ? tags.map((t) => String(t).trim()).filter(Boolean) : [],
    });

    const populated = await loadPopulatedPost(created._id);
    broadcastEvent('community_updated', { action: 'post_created', postId: String(created._id), post: populated });
    return res.status(201).json({ success: true, post: populated });
  } catch (err) {
    console.error('[POST /community error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to create post' });
  }
});

// POST /community/:id/like — Toggle like on post
router.post('/:id/like', async (req, res) => {
  try {
    const { userId } = req.body;
    const realUser = await verifyRealUser(userId);
    if (!realUser) {
      return res.status(401).json({ success: false, message: 'Real user login is required' });
    }
    const post = await CommunityPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const wasLiked = (post.likes || []).some((id) => String(id) === String(userId));
    post.likes = toggleObjectId(post.likes || [], userId);
    await post.save();
    const populated = await loadPopulatedPost(post._id);
    broadcastEvent('community_updated', { action: 'post_liked', postId: String(post._id), post: populated });

    const postAuthorId = String(post.authorId);
    if (!wasLiked && postAuthorId && postAuthorId !== String(userId)) {
      emitToUser(postAuthorId, 'new_notification', {
        category: 'community',
        title: `${getActorHandle(realUser)} liked your post`,
        body: (post.title || post.body || '').slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }
    return res.json({ success: true, post: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to toggle like' });
  }
});

// POST /community/:id/share — Increment share counter (public)
router.post('/:id/share', async (req, res) => {
  try {
    const post = await CommunityPost.findByIdAndUpdate(
      req.params.id,
      { $inc: { sharesCount: 1 } },
      { new: true }
    );
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    const populated = await loadPopulatedPost(post._id);
    broadcastEvent('community_updated', { action: 'post_shared', postId: String(post._id), post: populated });

    const postAuthorId = String(post.authorId);
    const sharerId = req.body?.userId ? String(req.body.userId) : '';
    if (postAuthorId && postAuthorId !== sharerId) {
      emitToUser(postAuthorId, 'new_notification', {
        category: 'community',
        title: 'Your post was shared!',
        body: (post.title || post.body || '').slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }
    return res.json({ success: true, post: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to record share' });
  }
});

// POST /community/:id/comments — Add a top-level comment
router.post('/:id/comments', async (req, res) => {
  try {
    const { authorId, body } = req.body;
    const realUser = await verifyRealUser(authorId);
    if (!realUser) {
      return res.status(401).json({ success: false, message: 'Real user login is required to comment' });
    }
    if (!body || !String(body).trim()) {
      return res.status(400).json({ success: false, message: 'Comment text is required' });
    }
    const post = await CommunityPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    post.comments.push({
      authorId: new mongoose.Types.ObjectId(String(authorId)),
      body: String(body).trim(),
      likes: [],
      replies: [],
    });
    await post.save();
    const populated = await loadPopulatedPost(post._id);
    broadcastEvent('community_updated', { action: 'comment_added', postId: String(post._id), post: populated });

    const postAuthorId = String(post.authorId);
    if (postAuthorId && postAuthorId !== String(authorId)) {
      emitToUser(postAuthorId, 'new_notification', {
        category: 'community',
        title: `${getActorHandle(realUser)} commented on your post`,
        body: String(body).trim().slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }

    return res.status(201).json({ success: true, post: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to add comment' });
  }
});

// POST /community/:id/comments/:commentId/like — Toggle like on a comment
router.post('/:id/comments/:commentId/like', async (req, res) => {
  try {
    const { userId } = req.body;
    const realUser = await verifyRealUser(userId);
    if (!realUser) {
      return res.status(401).json({ success: false, message: 'Real user login is required' });
    }
    const post = await CommunityPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    const wasLiked = (comment.likes || []).some((id) => String(id) === String(userId));
    comment.likes = toggleObjectId(comment.likes || [], userId);
    await post.save();
    const populated = await loadPopulatedPost(post._id);
    broadcastEvent('community_updated', { action: 'comment_liked', postId: String(post._id), post: populated });

    const commentAuthorId = String(comment.authorId);
    if (!wasLiked && commentAuthorId && commentAuthorId !== String(userId)) {
      emitToUser(commentAuthorId, 'new_notification', {
        category: 'community',
        title: `${getActorHandle(realUser)} liked your comment`,
        body: (comment.body || '').slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }
    return res.json({ success: true, post: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to like comment' });
  }
});

// POST /community/:id/comments/:commentId/replies — Add a nested reply to a comment
router.post('/:id/comments/:commentId/replies', async (req, res) => {
  try {
    const { authorId, body } = req.body;
    const realUser = await verifyRealUser(authorId);
    if (!realUser) {
      return res.status(401).json({ success: false, message: 'Real user login is required to comment' });
    }
    if (!body || !String(body).trim()) {
      return res.status(400).json({ success: false, message: 'Reply text is required' });
    }
    const post = await CommunityPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    comment.replies.push({
      authorId: new mongoose.Types.ObjectId(String(authorId)),
      body: String(body).trim(),
      likes: [],
    });
    await post.save();
    const populated = await loadPopulatedPost(post._id);
    broadcastEvent('community_updated', { action: 'reply_added', postId: String(post._id), post: populated });

    const commentAuthorId = String(comment.authorId);
    const postAuthorId = String(post.authorId);
    const actorHandle = getActorHandle(realUser);
    if (commentAuthorId && commentAuthorId !== String(authorId)) {
      emitToUser(commentAuthorId, 'new_notification', {
        category: 'community',
        title: `${actorHandle} replied to your comment`,
        body: String(body).trim().slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }
    if (postAuthorId && postAuthorId !== String(authorId) && postAuthorId !== commentAuthorId) {
      emitToUser(postAuthorId, 'new_notification', {
        category: 'community',
        title: `${actorHandle} replied on your post`,
        body: String(body).trim().slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }

    return res.status(201).json({ success: true, post: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to add reply' });
  }
});

// POST /community/:id/comments/:commentId/replies/:replyId/like — Toggle like on a reply
router.post('/:id/comments/:commentId/replies/:replyId/like', async (req, res) => {
  try {
    const { userId } = req.body;
    const realUser = await verifyRealUser(userId);
    if (!realUser) {
      return res.status(401).json({ success: false, message: 'Real user login is required' });
    }
    const post = await CommunityPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });
    const reply = comment.replies.id(req.params.replyId);
    if (!reply) return res.status(404).json({ success: false, message: 'Reply not found' });

    const wasLiked = (reply.likes || []).some((id) => String(id) === String(userId));
    reply.likes = toggleObjectId(reply.likes || [], userId);
    await post.save();
    const populated = await loadPopulatedPost(post._id);
    broadcastEvent('community_updated', { action: 'reply_liked', postId: String(post._id), post: populated });

    const replyAuthorId = String(reply.authorId);
    if (!wasLiked && replyAuthorId && replyAuthorId !== String(userId)) {
      emitToUser(replyAuthorId, 'new_notification', {
        category: 'community',
        title: `${getActorHandle(realUser)} liked your reply`,
        body: (reply.body || '').slice(0, 90),
        metadata: { postId: String(post._id), link: `/community/${post._id}` },
      });
    }
    return res.json({ success: true, post: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to like reply' });
  }
});

// DELETE /community/:id — Delete own post
router.delete('/:id', async (req, res) => {
  try {
    const { userId } = req.body || {};
    const post = await CommunityPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (userId && String(post.authorId) !== String(userId)) {
      return res.status(403).json({ success: false, message: 'Only the author can delete this post' });
    }
    await CommunityPost.findByIdAndDelete(req.params.id);
    broadcastEvent('community_updated', { action: 'post_deleted', postId: String(req.params.id) });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to delete post' });
  }
});

module.exports = router;
