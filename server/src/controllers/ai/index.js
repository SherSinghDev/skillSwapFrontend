const express = require('express');
const router = express.Router();
const {
  BEDROCK_REGION,
  PRIMARY_MODEL_ID,
  converseNova,
  converseStreamNova,
} = require('../../utils/bedrock');

/**
 * GET /ai/health
 * Health/config diagnostic endpoint (no secrets exposed)
 */
router.get('/health', (req, res) => {
  res.json({
    ok: true,
    provider: 'aws-bedrock',
    modelId: PRIMARY_MODEL_ID,
    region: BEDROCK_REGION,
    authMode: 'ec2-iam-role',
  });
});

/**
 * POST /ai/chat
 * Standard non-streaming chat completion via Amazon Bedrock Converse API (amazon.nova-2-lite-v1:0)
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

    const result = await converseNova(normalizedMessages, { temperature, maxTokens });
    return res.json({
      success: true,
      text: result.text,
      content: result.text,
      modelId: result.modelId,
      usage: result.usage,
      stopReason: result.stopReason,
    });
  } catch (err) {
    console.error('[AI /chat Bedrock Error]', err?.name, err?.message || err);
    return res.status(err?.$metadata?.httpStatusCode || 500).json({
      success: false,
      message: err?.message || 'Amazon Bedrock AI request failed',
      code: err?.name || 'BedrockError',
    });
  }
});

/**
 * POST /ai/chat/stream
 * Server-Sent Events (SSE) streaming chat completion via Amazon Bedrock ConverseStream API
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

    await converseStreamNova(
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
    console.error('[AI /chat/stream Bedrock Error]', err?.name, err?.message || err);
    if (!res.headersSent) {
      return res.status(err?.$metadata?.httpStatusCode || 500).json({
        success: false,
        message: err?.message || 'Amazon Bedrock AI streaming failed',
        code: err?.name || 'BedrockStreamError',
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
