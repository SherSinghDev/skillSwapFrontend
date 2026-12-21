const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const Course = require('../../models/Course');
const CourseEnrollment = require('../../models/CourseEnrollment');
const User = require('../../models/User');
const {
  createPresignedUploadUrl,
  createPresignedGetUrl,
  createMemoryUpload,
  uploadMulterFileToS3,
  getS3ObjectStream,
} = require('../../utils/s3Storage');

const STREAM_SECRET = process.env.JWT_SECRET || process.env.STREAM_SECRET || 'leteski-course-stream-secret';

function createStreamToken(courseId, lectureId, userId = '', expiresInSec = 7200) {
  const exp = Math.floor(Date.now() / 1000) + expiresInSec;
  const payload = `${courseId}:${lectureId}:${userId}:${exp}`;
  const sig = crypto.createHmac('sha256', STREAM_SECRET).update(payload).digest('hex');
  return { token: sig, exp };
}

function verifyStreamToken(courseId, lectureId, userId = '', exp, token) {
  if (!token || !exp) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const payload = `${courseId}:${lectureId}:${userId}:${exp}`;
  const expected = crypto.createHmac('sha256', STREAM_SECRET).update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(token)));
}

function buildPublicBaseUrl(req) {
  if (process.env.BACKEND_PUBLIC_URL) {
    return process.env.BACKEND_PUBLIC_URL.replace(/\/$/, '');
  }
  const host = req.get('host') || 'localhost:3201';
  const proto = host.includes('localhost') || host.includes('127.0.0.1') ? req.protocol || 'http' : 'https';
  return `${proto}://${host}`;
}

const assetUpload = createMemoryUpload({ maxSizeBytes: 250 * 1024 * 1024 });

function recomputeCourseTotals(sections = []) {
  let totalLectures = 0;
  let totalDurationSec = 0;
  const normalized = (Array.isArray(sections) ? sections : []).map((sec, sIdx) => {
    const lectures = (Array.isArray(sec.lectures) ? sec.lectures : []).map((lec, lIdx) => {
      totalLectures += 1;
      const dur = Math.max(0, Number(lec.durationSec || 0));
      totalDurationSec += dur;
      return {
        ...lec,
        durationSec: dur,
        order: lec.order ?? lIdx,
        isFreePreview: Boolean(lec.isFreePreview),
      };
    });
    return {
      ...sec,
      order: sec.order ?? sIdx,
      lectures,
    };
  });
  return { sections: normalized, totalLectures, totalDurationSec };
}

function sanitizeCourseForViewer(courseDoc, { isOwner = false, isEnrolled = false } = {}) {
  const course = courseDoc.toObject ? courseDoc.toObject() : { ...courseDoc };
  if (isOwner || isEnrolled) {
    return course;
  }
  course.sections = (course.sections || []).map((sec) => ({
    ...sec,
    lectures: (sec.lectures || []).map((lec) => {
      if (lec.isFreePreview) return lec;
      return {
        ...lec,
        videoKey: '',
        videoUrl: '',
        resourceKey: '',
        resourceUrl: '',
      };
    }),
  }));
  return course;
}

// POST /courses/presigned-upload
// Direct-to-S3 Presigned PUT URL for large videos, PDFs, thumbnails
router.post('/presigned-upload', async (req, res) => {
  try {
    const { filename, contentType, prefix = 'course' } = req.body || {};
    if (!filename) {
      return res.status(400).json({ message: 'filename is required' });
    }
    const result = await createPresignedUploadUrl({
      folder: 'courses',
      filename,
      contentType: contentType || 'application/octet-stream',
      prefix,
      expiresIn: 900,
    });
    res.json(result);
  } catch (err) {
    console.error('[Courses Presigned Upload Error]', err);
    res.status(500).json({ message: err.message || 'Failed to generate upload URL' });
  }
});

// POST /courses/upload-asset (multipart helper for thumbnails / small PDFs)
router.post('/upload-asset', assetUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    const prefix = req.body?.prefix || 'course-asset';
    const result = await uploadMulterFileToS3(req.file, {
      folder: 'courses',
      prefix,
    });
    res.json(result);
  } catch (err) {
    console.error('[Courses Asset Upload Error]', err);
    res.status(500).json({ message: err.message || 'Failed to upload asset' });
  }
});

// GET /courses (Published courses for Learner / Swapper browse)
router.get('/', async (req, res) => {
  try {
    const { category, level, priceType, search, minRating } = req.query;
    const filter = { status: 'published' };

    if (category && category !== 'All') {
      filter.category = category;
    }
    if (level && level !== 'All') {
      filter.level = level;
    }
    if (priceType === 'free') {
      filter.priceInr = 0;
    } else if (priceType === 'paid') {
      filter.priceInr = { $gt: 0 };
    }
    if (minRating) {
      filter.rating = { $gte: Number(minRating) };
    }
    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim(), 'i');
      filter.$or = [{ title: rx }, { subtitle: rx }, { description: rx }, { category: rx }, { subCategory: rx }];
    }

    const courses = await Course.find(filter)
      .populate('teacherId', 'name username avatar avatarUrl bio isVerified')
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = courses.map((c) => sanitizeCourseForViewer(c, { isOwner: false, isEnrolled: false }));
    res.json(sanitized);
  } catch (err) {
    console.error('[Courses List Error]', err);
    res.status(500).json({ message: 'Failed to fetch courses' });
  }
});

// GET /courses/teacher/:teacherId (Teacher Dashboard: draft + published + revenue stats)
router.get('/teacher/:teacherId', async (req, res) => {
  try {
    const { teacherId } = req.params;
    const courses = await Course.find({ teacherId }).sort({ updatedAt: -1 }).lean();
    const enrollments = await CourseEnrollment.find({ teacherId }).lean();

    const totalRevenueInr = enrollments.reduce((sum, e) => sum + Number(e.amountInr || 0), 0);
    const teacherEarningsInr = enrollments.reduce((sum, e) => sum + Number(e.teacherShareInr || 0), 0);

    res.json({
      courses,
      stats: {
        totalCourses: courses.length,
        publishedCount: courses.filter((c) => c.status === 'published').length,
        draftCount: courses.filter((c) => c.status === 'draft').length,
        totalStudents: enrollments.length,
        totalRevenueInr: Math.round(totalRevenueInr * 100) / 100,
        teacherEarningsInr: Math.round(teacherEarningsInr * 100) / 100,
      },
    });
  } catch (err) {
    console.error('[Teacher Courses Error]', err);
    res.status(500).json({ message: 'Failed to fetch teacher courses' });
  }
});

// GET /courses/my-learning/:studentId (Purchased/Enrolled courses + progress)
router.get('/my-learning/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const enrollments = await CourseEnrollment.find({ studentId })
      .populate({
        path: 'courseId',
        populate: { path: 'teacherId', select: 'name username avatar avatarUrl bio isVerified' },
      })
      .sort({ updatedAt: -1 })
      .lean();

    const valid = enrollments.filter((e) => e.courseId);
    res.json(valid);
  } catch (err) {
    console.error('[My Learning Error]', err);
    res.status(500).json({ message: 'Failed to fetch enrolled courses' });
  }
});

// GET /courses/:id (Course Details)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    const course = await Course.findById(id).populate(
      'teacherId',
      'name username avatar avatarUrl bio isVerified location'
    );
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const teacherObjId = course.teacherId?._id || course.teacherId;
    const isOwner = Boolean(userId && String(teacherObjId) === String(userId));

    let enrollment = null;
    if (userId && !isOwner) {
      enrollment = await CourseEnrollment.findOne({ courseId: course._id, studentId: userId }).lean();
    }
    const isEnrolled = Boolean(enrollment);

    if (course.status === 'draft' && !isOwner) {
      return res.status(404).json({ message: 'Course is not published yet' });
    }

    const sanitized = sanitizeCourseForViewer(course, { isOwner, isEnrolled });
    res.json({
      course: sanitized,
      isOwner,
      isEnrolled,
      enrollment,
      coursePaymentMode: (process.env.COURSE_PAYMENT_MODE || 'production').toLowerCase(),
    });
  } catch (err) {
    console.error('[Course Detail Error]', err);
    res.status(500).json({ message: 'Failed to load course details' });
  }
});

// POST /courses (Create Course)
router.post('/', async (req, res) => {
  try {
    const {
      teacherId,
      title,
      subtitle,
      description,
      category,
      subCategory,
      level,
      language,
      thumbnail,
      promoVideoKey,
      promoVideoUrl,
      whatYouWillLearn,
      requirements,
      priceInr,
      priceCredits,
      status,
      sections,
    } = req.body;

    if (!teacherId || !title) {
      return res.status(400).json({ message: 'teacherId and title are required' });
    }

    const computed = recomputeCourseTotals(sections);
    const course = await Course.create({
      teacherId,
      title: String(title).trim(),
      subtitle: subtitle ? String(subtitle).trim() : '',
      description: description || '',
      category: category || 'Technology',
      subCategory: subCategory ? String(subCategory).trim() : '',
      level: level || 'All Levels',
      language: language || 'English',
      thumbnail: thumbnail || '',
      promoVideoKey: promoVideoKey || '',
      promoVideoUrl: promoVideoUrl || '',
      whatYouWillLearn: Array.isArray(whatYouWillLearn) ? whatYouWillLearn.filter(Boolean) : [],
      requirements: Array.isArray(requirements) ? requirements.filter(Boolean) : [],
      priceInr: Math.max(0, Number(priceInr || 0)),
      priceCredits: Math.max(0, Number(priceCredits || 0)),
      status: status === 'published' ? 'published' : 'draft',
      sections: computed.sections,
      totalLectures: computed.totalLectures,
      totalDurationSec: computed.totalDurationSec,
    });

    res.status(201).json(course);
  } catch (err) {
    console.error('[Create Course Error]', err);
    res.status(500).json({ message: err.message || 'Failed to create course' });
  }
});

// PUT /courses/:id (Update Course & Curriculum)
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const {
      teacherId,
      title,
      subtitle,
      description,
      category,
      subCategory,
      level,
      language,
      thumbnail,
      promoVideoKey,
      promoVideoUrl,
      whatYouWillLearn,
      requirements,
      priceInr,
      priceCredits,
      status,
      sections,
    } = req.body;

    if (teacherId && String(course.teacherId) !== String(teacherId)) {
      return res.status(403).json({ message: 'Not authorized to edit this course' });
    }

    if (title !== undefined) course.title = String(title).trim();
    if (subtitle !== undefined) course.subtitle = String(subtitle).trim();
    if (description !== undefined) course.description = description;
    if (category !== undefined) course.category = category;
    if (subCategory !== undefined) course.subCategory = String(subCategory).trim();
    if (level !== undefined) course.level = level;
    if (language !== undefined) course.language = language;
    if (thumbnail !== undefined) course.thumbnail = thumbnail;
    if (promoVideoKey !== undefined) course.promoVideoKey = promoVideoKey;
    if (promoVideoUrl !== undefined) course.promoVideoUrl = promoVideoUrl;
    if (Array.isArray(whatYouWillLearn)) course.whatYouWillLearn = whatYouWillLearn.filter(Boolean);
    if (Array.isArray(requirements)) course.requirements = requirements.filter(Boolean);
    if (priceInr !== undefined) course.priceInr = Math.max(0, Number(priceInr || 0));
    if (priceCredits !== undefined) course.priceCredits = Math.max(0, Number(priceCredits || 0));
    if (status === 'published' || status === 'draft') course.status = status;

    if (Array.isArray(sections)) {
      const computed = recomputeCourseTotals(sections);
      course.sections = computed.sections;
      course.totalLectures = computed.totalLectures;
      course.totalDurationSec = computed.totalDurationSec;
    }

    await course.save();
    res.json(course);
  } catch (err) {
    console.error('[Update Course Error]', err);
    res.status(500).json({ message: err.message || 'Failed to update course' });
  }
});

// DELETE /courses/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { teacherId } = req.query;
    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }
    if (teacherId && String(course.teacherId) !== String(teacherId)) {
      return res.status(403).json({ message: 'Not authorized to delete this course' });
    }
    await Course.findByIdAndDelete(id);
    res.json({ success: true });
  } catch (err) {
    console.error('[Delete Course Error]', err);
    res.status(500).json({ message: 'Failed to delete course' });
  }
});

// GET /courses/:id/lectures/:lectureId/playback
// Protected Streaming: returns 2-hour temporary S3 Signed GET URL if free preview, enrolled, or teacher
router.get('/:id/lectures/:lectureId/playback', async (req, res) => {
  try {
    const { id, lectureId } = req.params;
    const { userId } = req.query;

    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const isOwner = Boolean(userId && String(course.teacherId) === String(userId));

    const isWeb = String(req.query.platform || '').toLowerCase() === 'web';

    // Handle promo video playback
    if (lectureId === 'promo') {
      let promoUrl = '';
      if (course.promoVideoKey) {
        if (isWeb) {
          const { token, exp } = createStreamToken(id, 'promo', String(userId || ''), 7200);
          promoUrl = `${buildPublicBaseUrl(req)}/courses/${id}/lectures/promo/stream?uid=${encodeURIComponent(String(userId || ''))}&exp=${exp}&token=${token}`;
        } else {
          promoUrl = await createPresignedGetUrl(course.promoVideoKey, 7200);
        }
      } else {
        promoUrl = course.promoVideoUrl || '';
      }
      return res.json({ playbackUrl: promoUrl, isFreePreview: true });
    }

    let foundLecture = null;
    for (const sec of course.sections || []) {
      const match = (sec.lectures || []).find((l) => String(l._id) === String(lectureId));
      if (match) {
        foundLecture = match;
        break;
      }
    }

    if (!foundLecture) {
      return res.status(404).json({ message: 'Lecture not found' });
    }

    let isEnrolled = false;
    if (userId && !isOwner) {
      const enrollment = await CourseEnrollment.findOne({ courseId: course._id, studentId: userId });
      isEnrolled = Boolean(enrollment);
    }

    if (!foundLecture.isFreePreview && !isOwner && !isEnrolled) {
      return res.status(403).json({ message: 'Please purchase this course to watch this lecture' });
    }

    let playbackUrl = '';
    if (foundLecture.videoKey) {
      if (isWeb) {
        const { token, exp } = createStreamToken(id, String(foundLecture._id), String(userId || ''), 7200);
        playbackUrl = `${buildPublicBaseUrl(req)}/courses/${id}/lectures/${foundLecture._id}/stream?uid=${encodeURIComponent(String(userId || ''))}&exp=${exp}&token=${token}`;
      } else {
        playbackUrl = await createPresignedGetUrl(foundLecture.videoKey, 7200);
      }
    } else {
      playbackUrl = foundLecture.videoUrl || '';
    }

    const resourceUrl = foundLecture.resourceKey
      ? await createPresignedGetUrl(foundLecture.resourceKey, 7200)
      : foundLecture.resourceUrl;

    res.json({
      lectureId: String(foundLecture._id),
      title: foundLecture.title,
      playbackUrl: playbackUrl || '',
      resourceUrl: resourceUrl || '',
      resourceName: foundLecture.resourceName || '',
      expiresInSec: 7200,
    });
  } catch (err) {
    console.error('[Course Playback URL Error]', err);
    res.status(500).json({ message: 'Failed to authorize video playback' });
  }
});

// GET /courses/:id/lectures/:lectureId/stream
// Token-gated Range stream proxy that blocks direct new-tab / document navigation
router.get('/:id/lectures/:lectureId/stream', async (req, res) => {
  try {
    const { id, lectureId } = req.params;
    const { uid = '', exp, token } = req.query;

    // Block opening video URL directly in a new browser tab
    const fetchDest = String(req.headers['sec-fetch-dest'] || '').toLowerCase();
    const fetchMode = String(req.headers['sec-fetch-mode'] || '').toLowerCase();
    if (fetchDest === 'document' || fetchMode === 'navigate') {
      return res.status(403).send('Direct video download or new-tab playback is not allowed.');
    }

    let validToken = false;
    try {
      validToken = verifyStreamToken(id, lectureId, String(uid), exp, token);
    } catch {
      validToken = false;
    }
    if (!validToken) {
      return res.status(403).json({ message: 'Stream token invalid or expired' });
    }

    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    let videoKey = '';
    if (lectureId === 'promo') {
      videoKey = course.promoVideoKey || '';
    } else {
      for (const sec of course.sections || []) {
        const match = (sec.lectures || []).find((l) => String(l._id) === String(lectureId));
        if (match) {
          videoKey = match.videoKey || '';
          break;
        }
      }
    }

    if (!videoKey) {
      return res.status(404).json({ message: 'Video not found' });
    }

    const s3Res = await getS3ObjectStream(videoKey, req.headers.range);
    const statusCode = s3Res.ContentRange ? 206 : 200;

    res.status(statusCode);
    res.setHeader('Content-Type', s3Res.ContentType || 'video/mp4');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    if (s3Res.ContentLength != null) {
      res.setHeader('Content-Length', String(s3Res.ContentLength));
    }
    if (s3Res.ContentRange) {
      res.setHeader('Content-Range', s3Res.ContentRange);
    }

    if (s3Res.Body && typeof s3Res.Body.pipe === 'function') {
      s3Res.Body.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    console.error('[Course Stream Proxy Error]', err);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Failed to stream video' });
    }
  }
});

// POST /courses/:id/enroll-free
router.post('/:id/enroll-free', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    const course = await Course.findById(id);
    if (!course || course.status !== 'published') {
      return res.status(404).json({ message: 'Course not available' });
    }
    if (Number(course.priceInr || 0) > 0) {
      return res.status(400).json({ message: 'This course requires INR payment via Cashfree' });
    }

    let enrollment = await CourseEnrollment.findOne({ courseId: course._id, studentId: userId });
    if (!enrollment) {
      enrollment = await CourseEnrollment.create({
        courseId: course._id,
        studentId: userId,
        teacherId: course.teacherId,
        paymentMethod: 'free',
        amountInr: 0,
        teacherShareInr: 0,
        platformFeeInr: 0,
      });
      course.enrolledCount = (course.enrolledCount || 0) + 1;
      await course.save();
    }

    res.json({ success: true, enrollment });
  } catch (err) {
    console.error('[Free Enroll Error]', err);
    res.status(500).json({ message: 'Failed to enroll in course' });
  }
});

// POST /courses/:id/enroll-credits (Unlock paid course using Leteski Credits, used on iOS)
router.post('/:id/enroll-credits', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    const [course, student] = await Promise.all([Course.findById(id), User.findById(userId)]);
    if (!course || course.status !== 'published') {
      return res.status(404).json({ message: 'Course not available' });
    }
    if (!student) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (String(course.teacherId) === String(userId)) {
      return res.status(400).json({ message: 'You cannot purchase your own course' });
    }

    const existing = await CourseEnrollment.findOne({ courseId: course._id, studentId: userId });
    if (existing) {
      return res.json({ success: true, enrollment: existing, alreadyEnrolled: true });
    }

    const creditsRequired = Math.max(0, Math.ceil(Number(course.priceInr || 0)));
    if ((student.credits || 0) < creditsRequired) {
      return res.status(400).json({
        message: `Insufficient credits. You need ${creditsRequired} credits to unlock this course.`,
        creditsRequired,
        availableCredits: student.credits || 0,
      });
    }

    const PointTransaction = require('../../models/PointTransaction');
    if (creditsRequired > 0) {
      student.credits = (student.credits || 0) - creditsRequired;
      await student.save();

      await PointTransaction.create({
        userId: student._id,
        amount: creditsRequired,
        type: 'redeemed',
        source: 'class_taught',
        description: `Unlocked course "${course.title}" (${creditsRequired} credits)`,
      });
    }

    const teacherShareInr = Math.round(creditsRequired * 0.8 * 100) / 100;
    const platformFeeInr = Math.round((creditsRequired - teacherShareInr) * 100) / 100;

    const enrollment = await CourseEnrollment.create({
      courseId: course._id,
      studentId: student._id,
      teacherId: course.teacherId,
      paymentMethod: 'credits',
      amountInr: creditsRequired,
      creditsPaid: creditsRequired,
      teacherShareInr,
      platformFeeInr,
    });

    course.enrolledCount = (course.enrolledCount || 0) + 1;
    await course.save();

    const teacherPoints = Math.round(teacherShareInr);
    if (teacherPoints > 0 && course.teacherId) {
      await PointTransaction.create({
        userId: course.teacherId,
        amount: teacherPoints,
        type: 'earned',
        source: 'class_taught',
        description: `Course Sale (80% share): ${course.title} — ${teacherPoints} credits`,
      });
    }

    try {
      const { emitToUser, broadcastEvent } = require('../../socket');
      emitToUser(String(student._id), 'credits_updated', { userId: student._id, credits: student.credits });
      emitToUser(String(student._id), 'course_enrolled', { courseId: String(course._id), studentId: String(student._id) });
      emitToUser(String(course.teacherId), 'course_enrolled', { courseId: String(course._id), studentId: String(student._id) });
      emitToUser(String(course.teacherId), 'earnings_updated', { teacherId: String(course.teacherId) });
      broadcastEvent('course_updated', { courseId: String(course._id) });
    } catch {}

    res.json({ success: true, enrollment, newBalance: student.credits });
  } catch (err) {
    console.error('[Credits Course Enroll Error]', err);
    res.status(500).json({ message: 'Failed to unlock course with credits' });
  }
});

// POST /courses/:id/demo-purchase (Only active when COURSE_PAYMENT_MODE=demo)
router.post('/:id/demo-purchase', async (req, res) => {
  try {
    const mode = (process.env.COURSE_PAYMENT_MODE || 'production').toLowerCase();
    if (mode !== 'demo') {
      return res.status(403).json({ message: 'Demo course purchase is disabled in production mode' });
    }

    const { id } = req.params;
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    const course = await Course.findById(id);
    if (!course || course.status !== 'published') {
      return res.status(404).json({ message: 'Course not available' });
    }
    if (String(course.teacherId) === String(userId)) {
      return res.status(400).json({ message: 'You cannot purchase your own course' });
    }

    let enrollment = await CourseEnrollment.findOne({ courseId: course._id, studentId: userId });
    if (!enrollment) {
      enrollment = await CourseEnrollment.create({
        courseId: course._id,
        studentId: userId,
        teacherId: course.teacherId,
        paymentMethod: 'free',
        paymentOrderId: `demo_${Date.now()}`,
        amountInr: 0,
        teacherShareInr: 0,
        platformFeeInr: 0,
      });
      course.enrolledCount = (course.enrolledCount || 0) + 1;
      await course.save();

      try {
        const { emitToUser, broadcastEvent } = require('../../socket');
        emitToUser(String(userId), 'course_enrolled', {
          courseId: String(course._id),
          studentId: String(userId),
          teacherId: String(course.teacherId),
        });
        broadcastEvent('course_updated', { courseId: String(course._id) });
      } catch {}
    }

    res.json({ success: true, enrollment });
  } catch (err) {
    console.error('[Demo Course Purchase Error]', err);
    res.status(500).json({ message: 'Failed to complete demo purchase' });
  }
});

// POST /courses/:id/progress
router.post('/:id/progress', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, lectureId, completed, lastWatchedLectureId, lastPositionSec } = req.body;

    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    const course = await Course.findById(id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const enrollment = await CourseEnrollment.findOne({ courseId: id, studentId: userId });
    if (!enrollment) {
      return res.status(403).json({ message: 'Not enrolled in this course' });
    }

    if (lectureId !== undefined && typeof completed === 'boolean') {
      const set = new Set((enrollment.completedLectureIds || []).map(String));
      if (completed) {
        set.add(String(lectureId));
      } else {
        set.delete(String(lectureId));
      }
      enrollment.completedLectureIds = Array.from(set);
    }

    if (lastWatchedLectureId !== undefined) {
      enrollment.lastWatchedLectureId = String(lastWatchedLectureId);
    }
    if (lastPositionSec !== undefined) {
      enrollment.lastPositionSec = Math.max(0, Number(lastPositionSec || 0));
    }

    const totalLectures = Math.max(1, course.totalLectures || 1);
    const completedCount = enrollment.completedLectureIds.length;
    const pct = Math.min(100, Math.round((completedCount / totalLectures) * 100));
    enrollment.progressPercent = pct;
    if (pct >= 100 && !enrollment.completedAt) {
      enrollment.completedAt = new Date();
    }

    await enrollment.save();

    try {
      const { emitToUser } = require('../../socket');
      emitToUser(String(userId), 'course_progress_updated', {
        courseId: String(course._id),
        progressPercent: pct,
        completedLectureIds: enrollment.completedLectureIds,
        completedAt: enrollment.completedAt,
      });
    } catch {}

    res.json({ success: true, enrollment });
  } catch (err) {
    console.error('[Course Progress Error]', err);
    res.status(500).json({ message: 'Failed to update course progress' });
  }
});

// POST /courses/:id/notes
router.post('/:id/notes', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, lectureId, text, timestampSec = 0 } = req.body;
    if (!userId || !lectureId || !text?.trim()) {
      return res.status(400).json({ message: 'userId, lectureId, and text are required' });
    }

    const enrollment = await CourseEnrollment.findOne({ courseId: id, studentId: userId });
    if (!enrollment) {
      return res.status(403).json({ message: 'Not enrolled in this course' });
    }

    enrollment.notes.unshift({
      lectureId: String(lectureId),
      text: String(text).trim(),
      timestampSec: Math.max(0, Number(timestampSec || 0)),
    });
    await enrollment.save();
    res.json({ success: true, notes: enrollment.notes });
  } catch (err) {
    console.error('[Course Note Error]', err);
    res.status(500).json({ message: 'Failed to save note' });
  }
});

// POST /courses/:id/review
router.post('/:id/review', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, rating, comment = '' } = req.body;
    if (!userId || !rating) {
      return res.status(400).json({ message: 'userId and rating are required' });
    }

    const enrollment = await CourseEnrollment.findOne({ courseId: id, studentId: userId });
    if (!enrollment) {
      return res.status(403).json({ message: 'Only enrolled students can review this course' });
    }

    const [course, user] = await Promise.all([Course.findById(id), User.findById(userId)]);
    if (!course || !user) {
      return res.status(404).json({ message: 'Course or user not found' });
    }

    const numRating = Math.min(5, Math.max(1, Number(rating)));
    const existingIdx = (course.reviews || []).findIndex((r) => String(r.userId) === String(userId));
    const reviewEntry = {
      userId: user._id,
      userName: user.name || 'Student',
      userUsername: user.username || '',
      userAvatar: user.avatarUrl || user.avatar || '',
      rating: numRating,
      comment: String(comment).trim(),
      createdAt: new Date(),
    };

    if (existingIdx >= 0) {
      course.reviews[existingIdx] = reviewEntry;
    } else {
      course.reviews.unshift(reviewEntry);
    }

    const total = course.reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
    course.reviewsCount = course.reviews.length;
    course.rating = Math.round((total / Math.max(1, course.reviewsCount)) * 10) / 10;
    await course.save();

    res.json({ success: true, rating: course.rating, reviewsCount: course.reviewsCount, reviews: course.reviews });
  } catch (err) {
    console.error('[Course Review Error]', err);
    res.status(500).json({ message: 'Failed to submit review' });
  }
});

module.exports = router;
