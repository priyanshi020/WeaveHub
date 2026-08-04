import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const bool = (v, fallback = false) =>
  v === undefined ? fallback : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/weavehub',

  jwt: {
    secret: process.env.JWT_SECRET || 'weavehub_dev_access_secret_change_me',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'weavehub_dev_refresh_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  ai: {
    provider: process.env.AI_PROVIDER || 'auto',
    hfKey: process.env.HUGGINGFACE_API_KEY || '',
    hfModel: process.env.HUGGINGFACE_MODEL || 'meta-llama/Llama-3.1-8B-Instruct',
    hfBaseUrl: process.env.HUGGINGFACE_BASE_URL || 'https://router.huggingface.co/v1',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS || 20000),
  },

  trustProxy: bool(process.env.TRUST_PROXY, false),
};

export default env;
