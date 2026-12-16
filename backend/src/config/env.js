import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
  hindsightApiUrl: (
    process.env.HINDSIGHT_API_URL ||
    process.env.HINDSIGHT_BASE_URL ||
    'http://localhost:8888'
  ).trim(),
  hindsightApiKey: (process.env.HINDSIGHT_API_KEY || '').trim(),
  hindsightBankPrefix: (process.env.HINDSIGHT_BANK_PREFIX || 'recalldesk').trim(),
};

export function getServiceStatus() {
  return {
    groqConfigured: Boolean(env.groqApiKey && env.groqApiKey !== 'your_groq_api_key_here'),
    groqModel: env.groqModel,
    hindsightUrl: env.hindsightApiUrl,
    hindsightApiKeyConfigured: Boolean(env.hindsightApiKey),
  };
}
