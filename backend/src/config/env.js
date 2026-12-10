import 'dotenv/config';

const required = ['MONGODB_URI', 'JWT_SECRET', 'GEMINI_API_KEY', 'GROQ_API_KEY'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing required env vars: ${missing.join(', ')}`);
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters');
  process.exit(1);
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY,
  groqApiKey: process.env.GROQ_API_KEY,
  groqModelStrong: process.env.GROQ_MODEL_STRONG || 'openai/gpt-oss-120b',
  groqModelFast: process.env.GROQ_MODEL_FAST || 'openai/gpt-oss-20b',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  //added this
  llmTimeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 10000,
  embedTimeoutMs: Number(process.env.EMBED_TIMEOUT_MS) || 8000,
  requestBudgetMs: Number(process.env.REQUEST_BUDGET_MS) || 30000,
  //till this
  
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 25,
  minVectorScore: Number(process.env.MIN_VECTOR_SCORE) || 0.75,
  minRerankScore: Number(process.env.MIN_RERANK_SCORE) || 5,
  reranker: process.env.RERANKER || 'local',
  rerankTimeoutMs: Number(process.env.RERANK_TIMEOUT_MS) || 5000,
  minCeScore: Number(process.env.MIN_CE_SCORE) || -6, // cross-encoder logit, not 0-10
  tavilyApiKey: process.env.TAVILY_API_KEY || null,

  
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};