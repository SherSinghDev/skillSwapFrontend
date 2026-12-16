const express = require('express');
const router = express.Router();
const Skill = require('../../models/Skill');
const GroupClass = require('../../models/GroupClass');
const CertificateAssessment = require('../../models/CertificateAssessment');
const {
  BEDROCK_REGION,
  PRIMARY_MODEL_ID,
  converseNova,
  converseStreamNova,
} = require('../../utils/bedrock');
const {
  PRIMARY_GEMINI_MODEL_ID,
  converseGemini,
  converseStreamGemini,
} = require('../../utils/gemini');

async function runActiveConverse(messages, options) {
  return getActiveProvider() === 'bedrock'
    ? converseNova(messages, options)
    : converseGemini(messages, options);
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'and', 'or',
  'under', 'below', 'less', 'than', 'max', 'budget', 'rs', 'inr', 'rupees', 'credits',
  'credit', 'find', 'show', 'me', 'want', 'learn', 'teach', 'teacher', 'teachers',
  'class', 'classes', 'course', 'courses', 'skill', 'skills', 'need', 'looking', 'best',
  'cheap', 'affordable', 'good', 'some', 'please', 'who', 'can',
]);

function fallbackParseSearchIntent(query) {
  const lower = String(query || '').toLowerCase();
  const isFreeOnly = /\bfree\b/.test(lower);
  const priceMatch = lower.match(/(?:under|below|less than|max|within|upto|up to|<=?)\s*(?:rs\.?|₹|inr)?\s*(\d{1,6})/i)
    || lower.match(/(?:₹|rs\.?)\s*(\d{1,6})/i);
  const maxPrice = isFreeOnly ? 0 : (priceMatch ? Number(priceMatch[1]) : null);

  let level = null;
  if (/\bbeginner\b/.test(lower)) level = 'Beginner';
  else if (/\bintermediate\b/.test(lower)) level = 'Intermediate';
  else if (/\badvanced\b/.test(lower)) level = 'Advanced';
  else if (/\bexpert\b/.test(lower)) level = 'Expert';

  const keywords = lower
    .replace(/[^a-z0-9+\s#.-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  return {
    keywords: keywords.slice(0, 6),
    category: null,
    level,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : null,
    isFreeOnly,
    intentTab: null,
    summary: keywords.length > 0 ? keywords.join(', ') : query,
  };
}

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function buildAppKnowledgeContext(userQuestion) {
  try {
    const qWords = String(userQuestion || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
      .slice(0, 5);

    const regexList = qWords.map((w) => new RegExp(escapeRegex(w), 'i'));
    const skillQuery = regexList.length > 0
      ? { $or: [{ title: { $in: regexList } }, { category: { $in: regexList } }, { subCategory: { $in: regexList } }] }
      : {};
    const classQuery = regexList.length > 0
      ? { status: 'open', $or: [{ title: { $in: regexList } }, { category: { $in: regexList } }, { description: { $in: regexList } }] }
      : { status: 'open' };

    let [skills, classes, totalSkills, totalOpenClasses] = await Promise.all([
      Skill.find(skillQuery).populate('userId', 'name username rating').sort({ promoted: -1, createdAt: -1 }).limit(8).lean(),
      GroupClass.find(classQuery).populate('teacherId', 'name username').sort({ startISO: 1 }).limit(8).lean(),
      Skill.countDocuments(),
      GroupClass.countDocuments({ status: 'open' }),
    ]);

    if (skills.length === 0) {
      skills = await Skill.find().populate('userId', 'name username rating').sort({ promoted: -1, createdAt: -1 }).limit(6).lean();
    }
    if (classes.length === 0) {
      classes = await GroupClass.find({ status: 'open' }).populate('teacherId', 'name username').sort({ startISO: 1 }).limit(6).lean();
    }

    const classLines = classes.map((c) => {
      const teacherName = c.teacherId?.name || 'Teacher';
      const price = Number(c.seatPriceCredits) > 0 ? `${c.seatPriceCredits} credits` : 'Free';
      return `- "${c.title}" (${c.category}${c.subCategory ? ` / ${c.subCategory}` : ''}, ${c.level}, ${price}, ${c.sessionType || 'single'}, teacher: ${teacherName})`;
    });

    const skillLines = skills.map((s) => {
      const teacherName = s.userId?.name || 'Member';
      const price = s.pricingModel === 'free'
        ? 'Free / Swap'
        : s.pricingModel === 'monthly'
          ? `${s.monthlyPrice || 0} credits/mo`
          : `${s.pricePerSession || 0} credits/session`;
      return `- "${s.title}" (${s.category}, ${s.level}, ${price}, by ${teacherName})`;
    });

    return [
      `LIVE LETESKI PLATFORM SNAPSHOT (${totalOpenClasses} open group classes, ${totalSkills} listed skills):`,
      classLines.length > 0 ? `Open Group Classes:\n${classLines.join('\n')}` : 'Open Group Classes: None currently listed.',
      skillLines.length > 0 ? `Sample Listed Skills:\n${skillLines.join('\n')}` : 'Listed Skills: None currently listed.',
      `PLATFORM RULES & POLICIES:`,
      `- Skill Exchange (1-on-1): Members trade skills without money or book paid sessions. Both agree on schedule via chat and meet on built-in 100ms video calls.`,
      `- Group Classes & Certificates: Teachers can ONLY create a group class for a skill whose certificate is admin-approved. Group Class certificates are unlocked in Profile -> Certificates; 1-on-1 swap certificates are locked until the upcoming assessment is released.`,
      `- Credits & Payouts: 1 credit = ₹1 face value. Free group classes earn teachers 50 platform-sponsored credits per attending student; paid classes earn teachers 80% (20% platform fee).`,
      `- Verification & Trust Score: Identity verification uses Aadhaar eKYC (+30 Trust Points), plus Email, Phone, and LinkedIn verifications.`,
      `- Safety: Users can block or report others anytime; admin team reviews reports within 24 hours.`,
    ].join('\n\n');
  } catch (err) {
    console.warn('[AI] Failed to build app knowledge context:', err?.message || err);
    return '';
  }
}

function getActiveProvider() {
  const configured = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (configured === 'bedrock') return 'bedrock';
  if (configured === 'gemini') return 'gemini';
  // Default to Gemini while Bedrock is under review
  return 'gemini';
}

/**
 * GET /ai/health
 * Health/config diagnostic endpoint (no secrets exposed)
 */
router.get('/health', (req, res) => {
  const active = getActiveProvider();
  if (active === 'bedrock') {
    return res.json({
      ok: true,
      provider: 'aws-bedrock',
      modelId: PRIMARY_MODEL_ID,
      region: BEDROCK_REGION,
      authMode: 'ec2-iam-role',
    });
  }

  return res.json({
    ok: true,
    provider: 'google-gemini',
    modelId: PRIMARY_GEMINI_MODEL_ID,
    configured: Boolean(process.env.GEMINI_API_KEY),
  });
});

/**
 * POST /ai/chat
 * Standard non-streaming chat completion (Gemini active by default; Bedrock ready via AI_PROVIDER=bedrock)
 */
router.post('/chat', async (req, res) => {
  try {
    const { messages, prompt, temperature, maxTokens } = req.body || {};

    let normalizedMessages = Array.isArray(messages) ? messages : [];
    if (normalizedMessages.length === 0 && typeof prompt === 'string' && prompt.trim()) {
      normalizedMessages = [{ role: 'user', content: prompt.trim() }];
    }

    if (normalizedMessages.length === 0) {
      return res.status(400).json({ success: false, message: 'messages array or prompt is required' });
    }

    let finalMessages = normalizedMessages;
    if (req.body?.useAppContext) {
      const lastUserMsg = [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content || '';
      const appContext = await buildAppKnowledgeContext(lastUserMsg);
      if (appContext) {
        finalMessages = [
          {
            role: 'system',
            content: `You are Leteski App Q&A Assistant. Answer strictly using the live platform data and rules below whenever the user asks about courses, classes, skills, skill-swaps, credits, certificates, or platform rules. Be concise, accurate, and friendly without markdown.\n\n${appContext}`,
          },
          ...normalizedMessages.filter((m) => m.role !== 'system'),
        ];
      }
    }

    const active = getActiveProvider();
    const result =
      active === 'bedrock'
        ? await converseNova(finalMessages, { temperature, maxTokens })
        : await converseGemini(finalMessages, { temperature, maxTokens });

    return res.json({
      success: true,
      text: result.text,
      content: result.text,
      modelId: result.modelId,
      usage: result.usage,
      stopReason: result.stopReason,
    });
  } catch (err) {
    console.error('[AI /chat Error]', err?.name, err?.message || err);
    return res.status(err?.statusCode || err?.$metadata?.httpStatusCode || 500).json({
      success: false,
      message: err?.message || 'AI request failed',
      code: err?.name || 'AIError',
    });
  }
});

/**
 * POST /ai/chat/stream
 * Server-Sent Events (SSE) streaming chat completion
 */
router.post('/chat/stream', async (req, res) => {
  try {
    const { messages, prompt, temperature, maxTokens } = req.body || {};

    let normalizedMessages = Array.isArray(messages) ? messages : [];
    if (normalizedMessages.length === 0 && typeof prompt === 'string' && prompt.trim()) {
      normalizedMessages = [{ role: 'user', content: prompt.trim() }];
    }

    if (normalizedMessages.length === 0) {
      return res.status(400).json({ success: false, message: 'messages array or prompt is required' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }
    res.write(': connected\n\n');
    if (typeof res.flush === 'function') res.flush();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    const active = getActiveProvider();
    let finalMessages = normalizedMessages;

    if (req.body?.useAppContext) {
      const lastUserMsg = [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content || '';
      const appContext = await buildAppKnowledgeContext(lastUserMsg);
      if (appContext) {
        finalMessages = [
          {
            role: 'system',
            content: `You are Leteski App Q&A Assistant. Answer strictly using the live platform data and rules below whenever the user asks about courses, classes, skills, skill-swaps, credits, certificates, or platform rules. Be concise, accurate, and friendly without markdown.\n\n${appContext}`,
          },
          ...normalizedMessages.filter((m) => m.role !== 'system'),
        ];
      }
    }

    const runStream = active === 'bedrock' ? converseStreamNova : converseStreamGemini;

    await runStream(
      finalMessages,
      { temperature, maxTokens },
      (delta) => {
        if (!clientClosed) {
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
          if (typeof res.flush === 'function') res.flush();
        }
      }
    );

    if (!clientClosed) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (err) {
    console.error('[AI /chat/stream Error]', err?.name, err?.message || err);
    if (!res.headersSent) {
      return res.status(err?.statusCode || err?.$metadata?.httpStatusCode || 500).json({
        success: false,
        message: err?.message || 'AI streaming failed',
        code: err?.name || 'AIStreamError',
      });
    }
    try {
      res.write(`data: ${JSON.stringify({ error: err?.message || 'Stream error' })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    } catch {
      // ignore socket write error on closed response
    }
  }
});

/**
 * POST /ai/smart-search
 * Understand natural language search (skill, category, budget, level) and return matching MongoDB skills & open classes.
 */
router.post('/smart-search', async (req, res) => {
  try {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (rawQuery.length < 2) {
      return res.status(400).json({ success: false, message: 'Search query is required' });
    }

    let intent = fallbackParseSearchIntent(rawQuery);
    try {
      const extractionMessages = [
        {
          role: 'system',
          content:
            'Extract search intent from a user query on a skill-exchange & learning app. Return ONLY valid JSON with keys: {"keywords": string[], "category": string|null, "level": "Beginner"|"Intermediate"|"Advanced"|"Expert"|null, "maxPrice": number|null, "isFreeOnly": boolean, "intentTab": "teachers"|"learners"|"both"|null, "summary": string}. Keep keywords short core skill/topic words (no filler words like under, free, classes, teacher).',
        },
        {
          role: 'user',
          content: rawQuery,
        },
      ];
      const aiRes = await runActiveConverse(extractionMessages, { temperature: 0.1, maxTokens: 250 });
      const jsonMatch = String(aiRes?.text || '').match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        intent = {
          keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 6) : intent.keywords,
          category: typeof parsed.category === 'string' && parsed.category.trim() ? parsed.category.trim() : intent.category,
          level: ['Beginner', 'Intermediate', 'Advanced', 'Expert'].includes(parsed.level) ? parsed.level : intent.level,
          maxPrice: typeof parsed.maxPrice === 'number' && parsed.maxPrice >= 0 ? parsed.maxPrice : intent.maxPrice,
          isFreeOnly: Boolean(parsed.isFreeOnly || parsed.maxPrice === 0),
          intentTab: ['teachers', 'learners', 'both'].includes(parsed.intentTab) ? parsed.intentTab : null,
          summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim() : intent.summary,
        };
      }
    } catch (aiErr) {
      console.warn('[AI /smart-search] Falling back to deterministic parser:', aiErr?.message || aiErr);
    }

    const keywordRegexes = intent.keywords.map((kw) => new RegExp(escapeRegex(kw), 'i'));

    const skillFilter = {};
    const classFilter = { status: 'open' };

    if (intent.level) {
      skillFilter.level = intent.level;
      classFilter.level = intent.level;
    }

    if (intent.category) {
      const catRegex = new RegExp(escapeRegex(intent.category), 'i');
      skillFilter.category = catRegex;
      classFilter.category = catRegex;
    }

    if (intent.isFreeOnly) {
      skillFilter.$or = [{ pricingModel: 'free' }, { pricePerSession: 0 }];
      classFilter.seatPriceCredits = 0;
    } else if (typeof intent.maxPrice === 'number') {
      skillFilter.$or = [
        { pricingModel: 'free' },
        { pricePerSession: { $lte: intent.maxPrice } },
        { monthlyPrice: { $lte: intent.maxPrice } },
      ];
      classFilter.seatPriceCredits = { $lte: intent.maxPrice };
    }

    if (keywordRegexes.length > 0) {
      const kwSkillOr = [
        { title: { $in: keywordRegexes } },
        { subCategory: { $in: keywordRegexes } },
        { category: { $in: keywordRegexes } },
        { description: { $in: keywordRegexes } },
      ];
      const kwClassOr = [
        { title: { $in: keywordRegexes } },
        { subCategory: { $in: keywordRegexes } },
        { category: { $in: keywordRegexes } },
        { description: { $in: keywordRegexes } },
      ];
      skillFilter.$and = [...(skillFilter.$and || []), { $or: kwSkillOr }];
      classFilter.$and = [...(classFilter.$and || []), { $or: kwClassOr }];
    }

    const [matchedSkills, matchedClasses] = await Promise.all([
      Skill.find(skillFilter)
        .populate('userId', 'name username avatarUrl bio location rating totalSwaps skillsWanted')
        .sort({ promoted: -1, createdAt: -1 })
        .limit(30)
        .lean(),
      GroupClass.find(classFilter)
        .populate('teacherId', 'name username avatarUrl rating')
        .sort({ startISO: 1 })
        .limit(15)
        .lean(),
    ]);

    const skills = matchedSkills
      .filter((s) => s.userId && typeof s.userId === 'object')
      .map((s) => ({
        id: s._id.toString(),
        title: s.title,
        category: s.category,
        subCategory: s.subCategory || '',
        description: s.description || '',
        level: s.level,
        imageUrl: s.imageUrl,
        userId: s.userId._id.toString(),
        pricingModel: s.pricingModel || 'free',
        pricePerSession: s.pricePerSession,
        monthlyPrice: s.monthlyPrice,
        promoted: Boolean(s.promoted),
        certificateStatus: s.certificateStatus,
        user: {
          id: s.userId._id.toString(),
          name: s.userId.name || 'Member',
          username: s.userId.username || '',
          avatarUrl: s.userId.avatarUrl || '',
          bio: s.userId.bio || '',
          location: s.userId.location || '',
          rating: s.userId.rating ?? 5.0,
          totalSwaps: s.userId.totalSwaps ?? 0,
          skillsWanted: s.userId.skillsWanted || [],
        },
      }));

    const classes = matchedClasses.map((c) => ({
      id: c._id.toString(),
      title: c.title,
      category: c.category,
      subCategory: c.subCategory || '',
      level: c.level,
      seatPriceCredits: c.seatPriceCredits ?? 0,
      sessionType: c.sessionType || 'single',
      startISO: c.startISO,
      coverImageUrl: c.coverImageUrl || '',
      teacherName: c.teacherId?.name || 'Teacher',
      teacherUsername: c.teacherId?.username || '',
    }));

    return res.json({
      success: true,
      intent,
      skills,
      classes,
      summary: intent.summary,
    });
  } catch (err) {
    console.error('[AI /smart-search Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Smart search failed' });
  }
});

// GET /ai/assessment/status?userId=...
router.get('/assessment/status', async (req, res) => {
  try {
    const userId = String(req.query.userId || '');
    if (!userId || userId === '1') {
      return res.json({ success: true, passedCertIds: [], assessments: [] });
    }
    const assessments = await CertificateAssessment.find({ userId, passed: true })
      .sort({ completedAt: -1 })
      .lean();
    const passedCertIds = [...new Set(assessments.map((a) => String(a.certId)))];
    return res.json({ success: true, passedCertIds, assessments });
  } catch (err) {
    console.error('[AI /assessment/status Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Failed to load assessment status' });
  }
});

// POST /ai/assessment/generate — Generate 10 topic-specific MCQs using Gemini AI
router.post('/assessment/generate', async (req, res) => {
  try {
    const { topic, category = 'General', level = 'Intermediate' } = req.body || {};
    const cleanTopic = String(topic || '').trim();
    if (!cleanTopic) {
      return res.status(400).json({ success: false, message: 'Topic is required to generate assessment' });
    }

    const prompt = [
      {
        role: 'system',
        content:
          'You are an expert technical and skill assessment generator for Leteski. Output ONLY valid JSON (no markdown, no code fences, no extra text).',
      },
      {
        role: 'user',
        content: `Generate exactly 10 multiple-choice questions to test a student's practical understanding of the topic "${cleanTopic}" (Category: ${category}, Level: ${level}).
Return a JSON array of exactly 10 objects, each with:
- "question": string (clear, specific question about ${cleanTopic})
- "options": array of exactly 4 distinct answer strings
- "correctIndex": integer 0, 1, 2, or 3
- "explanation": short 1-sentence explanation of the correct answer

Strict rules:
- All 10 questions must be directly relevant to "${cleanTopic}".
- Do not include markdown or backticks. Return raw JSON array only.`,
      },
    ];

    const result = await converseGemini(prompt, { temperature: 0.4, maxTokens: 3200 });
    const raw = String(result?.text || '').trim();
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

    let parsed = [];
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\[[\s\S]*\]/);
      if (match) parsed = JSON.parse(match[0]);
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return res.status(500).json({ success: false, message: 'AI failed to generate valid questions. Please retry.' });
    }

    const questions = parsed.slice(0, 10).map((q, idx) => ({
      id: `q-${idx + 1}`,
      question: String(q.question || `Question ${idx + 1} on ${cleanTopic}`),
      options: Array.isArray(q.options) && q.options.length >= 4
        ? q.options.slice(0, 4).map((o) => String(o))
        : ['Option A', 'Option B', 'Option C', 'Option D'],
      correctIndex: typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3 ? q.correctIndex : 0,
      explanation: String(q.explanation || ''),
    }));

    return res.json({
      success: true,
      topic: cleanTopic,
      category,
      level,
      questions,
      modelId: result.modelId,
    });
  } catch (err) {
    console.error('[AI /assessment/generate Error]', err?.message || err);
    return res.status(500).json({ success: false, message: err?.message || 'Failed to generate assessment questions' });
  }
});

// POST /ai/assessment/submit — Save assessment attempt and unlock certificate if passed (>= 60%)
router.post('/assessment/submit', async (req, res) => {
  try {
    const { userId, certId, topic, category = 'General', level = 'Intermediate', score, totalQuestions = 10 } = req.body || {};
    if (!userId || !certId || typeof score !== 'number') {
      return res.status(400).json({ success: false, message: 'userId, certId, and score are required' });
    }
    const passingScore = Math.ceil(Number(totalQuestions) * 0.6); // 6 out of 10
    const passed = score >= passingScore;

    const record = await CertificateAssessment.create({
      userId,
      certId: String(certId),
      topic: String(topic || 'Skill Assessment'),
      category: String(category),
      level: String(level),
      score,
      totalQuestions,
      passed,
      completedAt: new Date(),
    });

    return res.json({
      success: true,
      passed,
      passingScore,
      assessment: record,
    });
  } catch (err) {
    console.error('[AI /assessment/submit Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Failed to submit assessment' });
  }
});

module.exports = router;
