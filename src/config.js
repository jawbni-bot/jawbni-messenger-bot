module.exports = {
  port: Number(process.env.PORT) || 3000,
  verifyToken: process.env.VERIFY_TOKEN || '',
  pageToken: process.env.PAGE_ACCESS_TOKEN || '',
  appSecret: process.env.APP_SECRET || '',
  groqKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  groqFallbackModel: process.env.GROQ_FALLBACK_MODEL || 'openai/gpt-oss-20b',
  // لائحة الموديلات بالترتيب (كل موديل عندو حصتو). "google:model" كتعني Gemini.
  groqModels: process.env.GROQ_MODELS || 'openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b,google:gemini-3.5-flash,google:gemini-3.5-flash-lite',
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiUrl: process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  groqVisionModel: process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
  groqSttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3',
  groqUrl: process.env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions',
  graphUrl: process.env.GRAPH_URL || 'https://graph.facebook.com/v21.0',
  maxVideoMB: Number(process.env.MAX_VIDEO_MB) || 100,
  monthlyBudgetMB: Number(process.env.MONTHLY_BUDGET_MB) || 4000,
  dlTimeoutMs: Number(process.env.DL_TIMEOUT_MS) || 15 * 60 * 1000,
  ytdlp: process.env.YTDLP_BIN || 'yt-dlp',
  // الحد الأقصى ديال الطلبات فالدقيقة لكل مستعمل (ضد السبام)
  rateLimitPerMin: Number(process.env.RATE_LIMIT_PER_MIN) || 8,
};
