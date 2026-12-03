const express = require('express');
const router = express.Router();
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

    const active = getActiveProvider();
    const result =
      active === 'bedrock'
        ? await converseNova(normalizedMessages, { temperature, maxTokens })
        : await converseGemini(normalizedMessages, { temperature, maxTokens });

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

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    const active = getActiveProvider();
    const runStream = active === 'bedrock' ? converseStreamNova : converseStreamGemini;

    await runStream(
      normalizedMessages,
      { temperature, maxTokens },
      (delta) => {
        if (!clientClosed) {
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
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

module.exports = router;
