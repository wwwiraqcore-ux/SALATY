import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import nodemailer from 'nodemailer';
import type { Request, Response, NextFunction } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_ADMIN_EMAIL = 'www.iraqcore@gmail.com';
const ADMIN_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || DEFAULT_ADMIN_EMAIL).trim();
const FIREBASE_PROJECT_ID = 'gen-lang-client-0088695205';
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'iqcore-store.json');

// Session & approval signing key (env var preferred, random in-memory fallback)
const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const APPROVAL_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SESSION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface RegistrationRecord {
  id: string;
  name: string;
  email: string;
  ip: string;
  passwordHash: string;
  passwordSalt: string;
  status: 'pending' | 'approved' | 'rejected';
  approvalNonce: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

interface RouletteSpinRecord {
  dayKey: string;
  spunAt: string;
  ip: string;
  resultId: string;
}

interface PersistedStore {
  registrations: RegistrationRecord[];
  rouletteSpins: Record<string, RouletteSpinRecord>;
}

interface PublicRegistration {
  id: string;
  name: string;
  email: string;
  ip: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

interface AuthenticatedMember {
  id: string;
  name: string;
  email: string;
  ip: string;
  status: 'approved';
  role: 'seller';
}

function ensureStore(): PersistedStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initial: PersistedStore = { registrations: [], rouletteSpins: {} };
      fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), { mode: 0o600 });
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    return {
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
      rouletteSpins:
        parsed.rouletteSpins && typeof parsed.rouletteSpins === 'object'
          ? parsed.rouletteSpins
          : {},
    };
  } catch {
    return { registrations: [], rouletteSpins: {} };
  }
}

function saveStore(store: PersistedStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, STORE_FILE);
}

let store: PersistedStore = ensureStore();

// Simple in-memory rate limiting per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw =
    typeof forwarded === 'string' && forwarded.trim().length > 0
      ? forwarded.split(',')[0].trim()
      : Array.isArray(forwarded) && forwarded.length > 0
        ? forwarded[0].trim()
        : req.ip || req.socket.remoteAddress || 'unknown';
  // Clean IPv6-mapped IPv4 prefix and strip any unexpected characters
  const cleaned = raw.replace(/^::ffff:/i, '').replace(/[^a-fA-F0-9.:]/g, '').slice(0, 64);
  return cleaned || 'unknown';
}

function getBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const rawProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof rawProto === 'string' && (rawProto === 'https' || rawProto === 'http')
      ? rawProto
      : req.protocol === 'https'
        ? 'https'
        : 'http';
  const rawHost = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  const host = String(rawHost).split(',')[0].trim().replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${proto}://${host}`;
}

function generateRegistrationId(): string {
  return `IQC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, expectedHashHex: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payloadObj: Record<string, unknown>): string {
  const data = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySignedPayload(token: string): Record<string, unknown> | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SIGNING_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toPublicRegistration(rec: RegistrationRecord): PublicRegistration {
  return {
    id: rec.id,
    name: rec.name,
    email: rec.email,
    ip: rec.ip,
    status: rec.status,
    createdAt: rec.createdAt,
    reviewedAt: rec.reviewedAt,
    reviewedBy: rec.reviewedBy ? 'admin' : null,
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeClientDayKey(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return getTodayKey();
}

function getRouletteKey(req: Request): string {
  const ip = extractClientIp(req);
  const clientIdRaw = req.headers['x-salaty-device'];
  const clientId =
    typeof clientIdRaw === 'string'
      ? clientIdRaw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : '';
  // Key primarily by IP (so clearing storage doesn't reset daily limit)
  return crypto
    .createHash('sha256')
    .update(`ip:${ip}|device:${clientId || 'default'}`)
    .digest('hex')
    .slice(0, 32);
}

function getRouletteIpOnlyKey(ip: string): string {
  return crypto.createHash('sha256').update(`ip-only:${ip}`).digest('hex').slice(0, 32);
}

// Cache Google's public x509 certificates for verifying Firebase ID tokens (no IAM required)
let cachedCerts: Record<string, string> = {};
let certCacheExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certCacheExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Google public certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certCacheExpiresAt = now + ttlMs;
  return cachedCerts;
}

async function verifyFirebaseAdminIdToken(
  idToken: string,
): Promise<{ email: string; uid: string } | null> {
  try {
    const segments = idToken.split('.');
    if (segments.length !== 3) return null;
    const [headerB64, payloadB64, signatureB64] = segments;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const validSig = verifier.verify(pem, Buffer.from(signatureB64, 'base64url'));
    if (!validSig) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (!payload.sub || !payload.email || payload.email_verified !== true) return null;
    if (
      payload.email.toLowerCase() !== DEFAULT_ADMIN_EMAIL.toLowerCase() &&
      payload.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
    ) {
      return null;
    }

    return { email: payload.email, uid: payload.sub };
  } catch {
    return null;
  }
}

async function sendApprovalEmailViaSmtp(payload: {
  record: PublicRegistration;
  approveUrl: string;
  rejectUrl: string;
}): Promise<boolean> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '').trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const recipient = (process.env.ADMIN_NOTIFY_EMAIL || DEFAULT_ADMIN_EMAIL).trim();

  if (!smtpUser || !smtpPass || !recipient) {
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const formattedDate = new Date(payload.record.createdAt).toLocaleString('ar-IQ');
    const html = `
      <div dir="rtl" style="font-family:system-ui,-apple-system,sans-serif;line-height:1.75;color:#06071b;max-width:560px;margin:auto;padding:24px;border:1px solid #dcdef2;border-radius:20px;background:#f9fafe;">
        <h2 style="margin:0 0 10px;color:#333bd5;">طلب تسجيل جديد — متجر سلتي (IQ Core)</h2>
        <p style="margin:0 0 14px;color:#3e405e;">وصل طلب انضمام جديد ويحتاج موافقتك لتفعيل لوحة إدارة المتجر:</p>
        <div style="background:#eef0fb;border-radius:14px;padding:14px 18px;font-size:14px;">
          <div><strong>الاسم:</strong> ${escapeHtml(payload.record.name)}</div>
          <div><strong>البريد الإلكتروني:</strong> <span dir="ltr" style="font-family:monospace;">${escapeHtml(payload.record.email)}</span></div>
          <div><strong>المعرّف الخاص (ID):</strong> <span dir="ltr" style="font-family:monospace;font-weight:bold;color:#333bd5;">${escapeHtml(payload.record.id)}</span></div>
          <div><strong>عنوان IP:</strong> <span dir="ltr" style="font-family:monospace;">${escapeHtml(payload.record.ip)}</span></div>
          <div><strong>الوقت:</strong> ${escapeHtml(formattedDate)}</div>
        </div>
        <div style="margin-top:22px;display:flex;gap:12px;flex-wrap:wrap;">
          <a href="${escapeHtml(payload.approveUrl)}" style="display:inline-block;padding:12px 24px;background:#333bd5;color:#f9fafe;text-decoration:none;border-radius:999px;font-weight:700;font-size:14px;">موافقة وتفعيل الحساب</a>
          <a href="${escapeHtml(payload.rejectUrl)}" style="display:inline-block;padding:12px 24px;background:#e5e7f5;color:#06071b;text-decoration:none;border-radius:999px;font-weight:600;font-size:14px;">رفض الطلب</a>
        </div>
        <p style="margin:18px 0 0;font-size:11px;color:#5c5f80;">هذه الروابط موقّعة وصالحة للاستخدام مرة واحدة فقط.</p>
      </div>
    `;

    const text = [
      'طلب تسجيل جديد — متجر سلتي (IQ Core)',
      '',
      `الاسم: ${payload.record.name}`,
      `البريد الإلكتروني: ${payload.record.email}`,
      `ID: ${payload.record.id}`,
      `IP: ${payload.record.ip}`,
      `الوقت: ${formattedDate}`,
      '',
      `للموافقة وتفعيل الحساب:\n${payload.approveUrl}`,
      '',
      `لرفض الطلب:\n${payload.rejectUrl}`,
    ].join('\n');

    await transporter.sendMail({
      from: `"سلتي — IQ Core" <${smtpUser}>`,
      to: recipient,
      subject: `طلب موافقة تسجيل جديد — ${payload.record.name} (${payload.record.id})`,
      text,
      html,
    });

    return true;
  } catch (err) {
    console.error('SMTP email dispatch failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

function requireMemberSession(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifySignedPayload(token);
  if (!payload || payload.kind !== 'member-session' || typeof payload.id !== 'string') {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }
  const record = store.registrations.find((r) => r.id === payload.id);
  if (!record || record.status !== 'approved') {
    res.status(403).json({ error: 'Account is not approved.' });
    return;
  }
  (req as Request & { member?: AuthenticatedMember }).member = {
    id: record.id,
    name: record.name,
    email: record.email,
    ip: record.ip,
    status: 'approved',
    role: 'seller',
  };
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = await verifyFirebaseAdminIdToken(token);
  if (!verified) {
    res.status(403).json({ error: 'Admin verification failed.' });
    return;
  }
  (req as Request & { adminEmail?: string }).adminEmail = verified.email;
  next();
}

function renderApprovalResultHtml(options: {
  ok: boolean;
  titleAr: string;
  messageAr: string;
  titleEn: string;
  record?: PublicRegistration;
}): string {
  const accent = options.ok ? '#333bd5' : '#b5387b';
  const details = options.record
    ? `
      <div style="margin:20px 0;padding:16px;border-radius:18px;background:#eef0fb;text-align:right;font-size:14px;">
        <div><strong>الاسم:</strong> ${escapeHtml(options.record.name)}</div>
        <div><strong>البريد:</strong> ${escapeHtml(options.record.email)}</div>
        <div><strong>ID:</strong> <span dir="ltr" style="font-family:monospace;">${escapeHtml(options.record.id)}</span></div>
        <div><strong>IP:</strong> <span dir="ltr" style="font-family:monospace;">${escapeHtml(options.record.ip)}</span></div>
        <div><strong>الحالة:</strong> ${escapeHtml(options.record.status === 'approved' ? 'مقبول ومفعّل' : options.record.status === 'rejected' ? 'مرفوض' : 'قيد الانتظار')}</div>
      </div>
    `
    : '';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(options.titleAr)} | سلتي — IQ Core</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(160deg,#f9fafe 0%,#eef0fc 55%,#f7eff9 100%);font-family:system-ui,-apple-system,sans-serif;color:#06071b;">
  <main style="max-width:460px;width:100%;background:rgba(255,255,255,0.82);backdrop-filter:blur(18px);border:1px solid #fff;border-radius:28px;padding:32px;text-align:center;box-shadow:0 24px 60px -20px rgba(6,7,27,0.2);">
    <h1 style="margin:0 0 8px;font-size:24px;color:${accent};">${escapeHtml(options.titleAr)}</h1>
    <p style="margin:0 0 4px;font-size:14px;color:#3e405e;">${escapeHtml(options.messageAr)}</p>
    <p style="margin:0;font-size:12px;color:#5c5f80;" dir="ltr">${escapeHtml(options.titleEn)}</p>
    ${details}
    <a href="/" style="display:inline-block;margin-top:12px;padding:12px 28px;border-radius:999px;background:linear-gradient(135deg,#333bd5,#b5387b);color:#fff;text-decoration:none;font-size:14px;font-weight:600;">العودة إلى متجر سلتي</a>
    <p style="margin:20px 0 0;font-size:11px;color:#5c5f80;">© ${new Date().getFullYear()} IQ Core</p>
  </main>
</body>
</html>`;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Lightweight security headers (avoid X-Frame-Options because AI Studio runs inside an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public client info (shows detected IP only; never exposes admin email)
  app.get('/api/client-info', (req, res) => {
    res.json({
      ip: extractClientIp(req),
    });
  });

  // Server-side admin check (returns boolean only; never exposes admin email to client)
  app.get('/api/auth/admin-check', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.json({ isAdmin: false });
      return;
    }
    const token = authHeader.slice(7).trim();
    const verified = await verifyFirebaseAdminIdToken(token);
    res.json({ isAdmin: Boolean(verified) });
  });

  // Submit registration request -> assigns unique ID & real IP -> automatically sends SMTP email to admin inbox
  app.post('/api/auth/request-access', async (req, res) => {
    const ip = extractClientIp(req);
    if (!checkRateLimit(`reg:${ip}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً. حاول بعد قليل.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'يرجى إدخال اسم صحيح (حرفان إلى 80 حرفاً).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }

    const existing = store.registrations.find((r) => r.email === email);
    if (existing && existing.status === 'approved') {
      res.status(409).json({
        error: 'هذا البريد مسجل وموافق عليه بالفعل. يمكنك تسجيل الدخول مباشرة.',
      });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const approvalNonce = crypto.randomBytes(16).toString('hex');
    const nowIso = new Date().toISOString();

    let record: RegistrationRecord;
    if (existing) {
      existing.name = name;
      existing.ip = ip;
      existing.passwordHash = hash;
      existing.passwordSalt = salt;
      existing.status = 'pending';
      existing.approvalNonce = approvalNonce;
      existing.createdAt = nowIso;
      existing.reviewedAt = null;
      existing.reviewedBy = null;
      record = existing;
    } else {
      let id = generateRegistrationId();
      while (store.registrations.some((r) => r.id === id)) {
        id = generateRegistrationId();
      }
      record = {
        id,
        name,
        email,
        ip,
        passwordHash: hash,
        passwordSalt: salt,
        status: 'pending',
        approvalNonce,
        createdAt: nowIso,
        reviewedAt: null,
        reviewedBy: null,
      };
      store.registrations.unshift(record);
    }

    saveStore(store);

    const baseUrl = getBaseUrl(req);
    const approveToken = signPayload({
      kind: 'approval',
      action: 'approve',
      id: record.id,
      nonce: approvalNonce,
      exp: Date.now() + APPROVAL_TOKEN_TTL_MS,
    });
    const rejectToken = signPayload({
      kind: 'approval',
      action: 'reject',
      id: record.id,
      nonce: approvalNonce,
      exp: Date.now() + APPROVAL_TOKEN_TTL_MS,
    });

    const approveUrl = `${baseUrl}/api/auth/approve?token=${encodeURIComponent(approveToken)}`;
    const rejectUrl = `${baseUrl}/api/auth/approve?token=${encodeURIComponent(rejectToken)}`;
    const publicRecord = toPublicRegistration(record);
    const autoEmailSent = await sendApprovalEmailViaSmtp({
      record: publicRecord,
      approveUrl,
      rejectUrl,
    });

    res.status(201).json({
      registration: publicRecord,
      autoEmailSent,
    });
  });

  // One-click signed approval/rejection link delivered to the admin inbox
  app.get('/api/auth/approve', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const payload = verifySignedPayload(token);

    if (
      !payload ||
      payload.kind !== 'approval' ||
      (payload.action !== 'approve' && payload.action !== 'reject') ||
      typeof payload.id !== 'string' ||
      typeof payload.nonce !== 'string'
    ) {
      res
        .status(400)
        .type('html')
        .send(
          renderApprovalResultHtml({
            ok: false,
            titleAr: 'رابط غير صالح أو منتهي الصلاحية',
            messageAr: 'يرجى مراجعة الطلب من لوحة الموافقات داخل المتجر.',
            titleEn: 'Invalid or expired approval link',
          }),
        );
      return;
    }

    const record = store.registrations.find((r) => r.id === payload.id);
    if (!record || record.approvalNonce !== payload.nonce) {
      res
        .status(404)
        .type('html')
        .send(
          renderApprovalResultHtml({
            ok: false,
            titleAr: 'تم استخدام هذا الرابط مسبقاً أو لم يُعثر على الطلب',
            messageAr: 'يمكنك التحقق من حالة الطلب من لوحة إدارة المتجر.',
            titleEn: 'This approval link has already been used or the request was not found',
          }),
        );
      return;
    }

    const approved = payload.action === 'approve';
    record.status = approved ? 'approved' : 'rejected';
    record.reviewedAt = new Date().toISOString();
    record.reviewedBy = 'admin';
    // Rotate nonce to guarantee single-use link
    record.approvalNonce = crypto.randomBytes(16).toString('hex');
    saveStore(store);

    res
      .status(200)
      .type('html')
      .send(
        renderApprovalResultHtml({
          ok: approved,
          titleAr: approved ? 'تمت الموافقة وتفعيل الحساب بنجاح' : 'تم رفض طلب التسجيل',
          messageAr: approved
            ? 'يمكن للمستخدم الآن تسجيل الدخول وستظهر له لوحة إدارة المتجر مباشرة.'
            : 'لن يتمكن هذا الحساب من الوصول إلى لوحة إدارة المتجر.',
          titleEn: approved
            ? 'Registration approved — Store Management unlocked'
            : 'Registration request rejected',
          record: toPublicRegistration(record),
        }),
      );
  });

  // Member login (Email + Password) — only succeeds when admin approved the account
  app.post('/api/auth/login', (req, res) => {
    const ip = extractClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'محاولات تسجيل دخول كثيرة. يرجى الانتظار قليلاً والمحاولة مجدداً.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
      return;
    }

    const record = store.registrations.find((r) => r.email === email);
    if (!record || !verifyPassword(password, record.passwordHash, record.passwordSalt)) {
      res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
      return;
    }

    if (record.status === 'pending') {
      res.status(403).json({
        error: `حسابك (${record.id}) ما زال بانتظار موافقة إدارة المتجر.`,
        status: 'pending',
        registration: toPublicRegistration(record),
      });
      return;
    }

    if (record.status === 'rejected') {
      res.status(403).json({
        error: 'تم رفض طلب التسجيل لهذا الحساب. يمكنك تقديم طلب جديد.',
        status: 'rejected',
      });
      return;
    }

    const token = signPayload({
      kind: 'member-session',
      id: record.id,
      email: record.email,
      exp: Date.now() + SESSION_TOKEN_TTL_MS,
    });

    res.json({
      token,
      member: {
        id: record.id,
        name: record.name,
        email: record.email,
        ip: record.ip,
        status: 'approved',
        role: 'seller',
      } satisfies AuthenticatedMember,
    });
  });

  // Check current member session
  app.get('/api/auth/me', requireMemberSession, (req, res) => {
    const member = (req as Request & { member?: AuthenticatedMember }).member;
    res.json({ member });
  });

  // Check registration status by ID + email (safe minimal info)
  app.get('/api/auth/status', (req, res) => {
    const id = typeof req.query.id === 'string' ? req.query.id.trim().toUpperCase() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (!/^IQC-[A-F0-9]{8}$/.test(id) || !isValidEmail(email)) {
      res.status(400).json({ error: 'Invalid query parameters.' });
      return;
    }
    const record = store.registrations.find((r) => r.id === id && r.email === email);
    if (!record) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    res.json({ registration: toPublicRegistration(record) });
  });

  // Admin: list all registrations (protected by verified Firebase Admin ID token)
  app.get('/api/admin/registrations', requireAdmin, (_req, res) => {
    res.json({
      registrations: store.registrations.map(toPublicRegistration),
    });
  });

  // Admin: approve or reject a registration directly inside the Store Management view
  app.post('/api/admin/registrations/:id/decision', requireAdmin, (req, res) => {
    const targetId = String(req.params.id || '').trim().toUpperCase();
    const action = (req.body as { action?: unknown })?.action;
    if (action !== 'approve' && action !== 'reject') {
      res.status(400).json({ error: 'Invalid decision action.' });
      return;
    }
    const record = store.registrations.find((r) => r.id === targetId);
    if (!record) {
      res.status(404).json({ error: 'Registration not found.' });
      return;
    }
    record.status = action === 'approve' ? 'approved' : 'rejected';
    record.reviewedAt = new Date().toISOString();
    record.reviewedBy = 'admin';
    record.approvalNonce = crypto.randomBytes(16).toString('hex');
    saveStore(store);
    res.json({ registration: toPublicRegistration(record) });
  });

  // Daily roulette limit: check status
  app.get('/api/roulette/status', (req, res) => {
    const dayKey = sanitizeClientDayKey(req.query.dayKey);
    const ip = extractClientIp(req);
    const key = getRouletteKey(req);
    const ipKey = getRouletteIpOnlyKey(ip);
    const rec = store.rouletteSpins[key] || store.rouletteSpins[ipKey];
    const spunToday = Boolean(rec && rec.dayKey === dayKey);
    res.json({
      canSpin: !spunToday,
      lastSpinDayKey: rec?.dayKey || null,
      spunAt: spunToday ? rec?.spunAt || null : null,
      dayKey,
    });
  });

  // Daily roulette limit: record today's spin atomically (once per day per IP / device)
  app.post('/api/roulette/spin', (req, res) => {
    const ip = extractClientIp(req);
    if (!checkRateLimit(`roulette:${ip}`, 15, 60 * 1000)) {
      res.status(429).json({ error: 'طلبات كثيرة، يرجى الانتظار.' });
      return;
    }
    const dayKey = sanitizeClientDayKey((req.body as { dayKey?: unknown })?.dayKey);
    const key = getRouletteKey(req);
    const ipKey = getRouletteIpOnlyKey(ip);
    const existing = store.rouletteSpins[key] || store.rouletteSpins[ipKey];

    if (existing && existing.dayKey === dayKey) {
      res.status(429).json({
        allowed: false,
        canSpin: false,
        lastSpinDayKey: existing.dayKey,
        spunAt: existing.spunAt,
        error: 'لقد استخدمت محاولتك اليوم بالفعل. عد غداً لتدوير العجلة مجدداً.',
      });
      return;
    }

    const spinRecord: RouletteSpinRecord = {
      dayKey,
      spunAt: new Date().toISOString(),
      ip,
      resultId: 'try-again',
    };
    store.rouletteSpins[key] = spinRecord;
    store.rouletteSpins[ipKey] = spinRecord;
    saveStore(store);

    res.json({
      allowed: true,
      canSpin: false,
      lastSpinDayKey: dayKey,
      spunAt: spinRecord.spunAt,
      result: 'tryAgain',
    });
  });

  // Frontend serving (Vite dev middleware in dev, static dist in prod)
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Salaty (IQ Core) server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
