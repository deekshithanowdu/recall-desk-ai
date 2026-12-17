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
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  whatsappToken: (process.env.WHATSAPP_API_TOKEN || '').trim(),
  instagramToken: (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim(),
  messengerToken: (process.env.MESSENGER_PAGE_TOKEN || '').trim(),
};

export function getChannelIntegrationsStatus() {
  return [
    {
      id: 'web_chat',
      name: 'Website Live Chat',
      connected: true,
      mode: 'Live Built-in Widget',
      requirements: 'Active via RecallDesk AI backend & Support Inbox',
    },
    {
      id: 'voice',
      name: 'Voice AI Support',
      connected: true,
      mode: 'Groq Whisper + Browser Speech',
      requirements: 'Active via Groq Whisper transcription & Web Speech readback',
    },
    {
      id: 'email',
      name: 'Email Support (SMTP/IMAP)',
      connected: Boolean(env.smtpHost),
      mode: env.smtpHost ? 'Connected' : 'Not Configured',
      requirements: 'Requires SMTP_HOST, SMTP_USER, SMTP_PASS in backend/.env for outbound delivery',
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business',
      connected: Boolean(env.whatsappToken),
      mode: env.whatsappToken ? 'Connected' : 'Not Configured',
      requirements: 'Requires WHATSAPP_API_TOKEN & webhook verification in backend/.env',
    },
    {
      id: 'instagram',
      name: 'Instagram Direct',
      connected: Boolean(env.instagramToken),
      mode: env.instagramToken ? 'Connected' : 'Not Configured',
      requirements: 'Requires INSTAGRAM_ACCESS_TOKEN in backend/.env',
    },
    {
      id: 'messenger',
      name: 'Facebook Messenger',
      connected: Boolean(env.messengerToken),
      mode: env.messengerToken ? 'Connected' : 'Not Configured',
      requirements: 'Requires MESSENGER_PAGE_TOKEN in backend/.env',
    },
  ];
}

export function getServiceStatus() {
  return {
    groqConfigured: Boolean(env.groqApiKey && env.groqApiKey !== 'your_groq_api_key_here'),
    groqModel: env.groqModel,
    hindsightUrl: env.hindsightApiUrl,
    hindsightApiKeyConfigured: Boolean(env.hindsightApiKey),
    postgresConfigured: Boolean(env.databaseUrl),
    channels: getChannelIntegrationsStatus(),
  };
}
