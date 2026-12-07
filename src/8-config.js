module.exports = {
  port: Number(process.env.PORT) || 3000,
  verifyToken: process.env.VERIFY_TOKEN || '',
  pageToken: process.env.PAGE_ACCESS_TOKEN || '',
  appSecret: process.env.APP_SECRET || '',
  groqKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  groqUrl: process.env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions',
  graphUrl: process.env.GRAPH_URL || 'https://graph.facebook.com/v21.0',
  maxVideoMB: Number(process.env.MAX_VIDEO_MB) || 25,
  ytdlp: process.env.YTDLP_BIN || 'yt-dlp',
  // الحد الأقصى ديال الطلبات فالدقيقة لكل مستعمل (ضد السبام)
  rateLimitPerMin: Number(process.env.RATE_LIMIT_PER_MIN) || 8,
};
