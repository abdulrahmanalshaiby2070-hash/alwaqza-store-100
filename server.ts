import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Pre-computed scrypt hash of the initial Super Admin passcode (plaintext is never stored in code or APK).
const INITIAL_PASSCODE_HASH =
  process.env.SUPER_ADMIN_PASSCODE_HASH ||
  'scrypt$16384$8$1$e1c084c287295c9ce8ccbc097df79635$274a0830c9d95ed0fca0eea65ef62029ef43021e4e68e9786e2804afb2e0cc971c4a153a6befd42a610371b590ed551bab330d3afd1716251c7c4fe74adf5184';

const COOKIE_NAME = 'alwaqza_sa_session';
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const ABSOLUTE_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const DEFAULT_IDLE_TIMEOUT_MINUTES = 60;

const PRIMARY_SUPER_ADMIN_EMAIL = 'alwqza.store@gmail.com';
const LEGACY_ADMIN_EMAIL = 'alwaqzastoreapp@gmail.com';

const FIREBASE_CONFIG_PATH = path.join(__dirname, 'firebase-applet-config.json');
let FIREBASE_PROJECT_ID = 'gen-lang-client-0569691542';
try {
  if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
    const rawConfig = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8'));
    if (rawConfig.projectId) {
      FIREBASE_PROJECT_ID = rawConfig.projectId;
    }
  }
} catch {
  // fallback to default
}

let cachedGoogleCerts: Record<string, string> = {};
let certsExpiry = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedGoogleCerts).length > 0 && now < certsExpiry) {
    return cachedGoogleCerts;
  }
  try {
    const res = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
    );
    if (res.ok) {
      const data = (await res.json()) as Record<string, string>;
      cachedGoogleCerts = data;
      const cc = res.headers.get('cache-control');
      const maxAgeMatch = cc?.match(/max-age=(\d+)/i);
      const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
      certsExpiry = now + maxAge * 1000;
      return cachedGoogleCerts;
    }
  } catch (err) {
    console.warn('Failed to fetch fresh Google public certificates:', err);
  }
  return cachedGoogleCerts;
}

interface DecodedFirebasePayload {
  iss: string;
  aud: string;
  sub: string;
  email?: string;
  email_verified?: boolean;
  exp: number;
  iat: number;
  name?: string;
  picture?: string;
}

async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string
): Promise<DecodedFirebasePayload | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8')
    ) as DecodedFirebasePayload;

    if (header.alg !== 'RS256' || !header.kid) return null;

    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return null;
    if (payload.aud !== expectedProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) return null;
    if (!payload.sub) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const valid = verifier.verify(cert, Buffer.from(parts[2], 'base64url'));
    if (!valid) return null;

    return payload;
  } catch (err) {
    console.error('Error verifying Firebase ID token:', err);
    return null;
  }
}

const VAULT_DIR = path.join(__dirname, '.server-data');
const VAULT_FILE = path.join(VAULT_DIR, 'super-admin-vault.json');
const UPLOADS_DIR = path.join(VAULT_DIR, 'uploads');

interface AdminSession {
  id: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  ipMasked: string;
  userAgentShort: string;
  role?: 'super_admin' | 'admin';
  email?: string;
  isPrimary?: boolean;
}

interface RateLimitBucket {
  failedAttempts: number;
  firstFailedAt: number;
  lockedUntil: number;
  totalLockouts: number;
}

interface AuditLogEntry {
  id: string;
  timestamp: string;
  event:
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOCKOUT_TRIGGERED'
    | 'LOGOUT'
    | 'SESSION_EXPIRED_IDLE'
    | 'PASSCODE_CHANGED'
    | 'PASSCODE_CHANGE_FAILED'
    | 'SECURITY_SETTINGS_UPDATED'
    | 'OTHER_SESSIONS_REVOKED'
    | 'UNAUTHORIZED_ACCESS_BLOCKED';
  ipMasked: string;
  details: string;
}

interface VaultData {
  passcodeHash: string;
  hmacSecret: string;
  idleTimeoutMinutes: number;
  sessions: Record<string, AdminSession>;
  rateLimits: Record<string, RateLimitBucket>;
  auditLogs: AuditLogEntry[];
}

function ensureVaultDir() {
  if (!fs.existsSync(VAULT_DIR)) {
    fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
  }
}

function loadVault(): VaultData {
  ensureVaultDir();
  if (fs.existsSync(VAULT_FILE)) {
    try {
      const raw = fs.readFileSync(VAULT_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<VaultData>;
      if (parsed.passcodeHash && parsed.hmacSecret) {
        return {
          passcodeHash: parsed.passcodeHash,
          hmacSecret: parsed.hmacSecret,
          idleTimeoutMinutes:
            typeof parsed.idleTimeoutMinutes === 'number' &&
            parsed.idleTimeoutMinutes >= 1 &&
            parsed.idleTimeoutMinutes <= 60
              ? parsed.idleTimeoutMinutes
              : DEFAULT_IDLE_TIMEOUT_MINUTES,
          sessions: parsed.sessions || {},
          rateLimits: parsed.rateLimits || {},
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
      }
    } catch {
      // Fallback to fresh vault below if corrupted
    }
  }

  const initialVault: VaultData = {
    passcodeHash: INITIAL_PASSCODE_HASH,
    hmacSecret:
      process.env.SUPER_ADMIN_SESSION_SECRET ||
      crypto.randomBytes(64).toString('hex'),
    idleTimeoutMinutes: DEFAULT_IDLE_TIMEOUT_MINUTES,
    sessions: {},
    rateLimits: {},
    auditLogs: [],
  };
  saveVault(initialVault);
  return initialVault;
}

function saveVault(vault: VaultData) {
  ensureVaultDir();
  const tmpFile = `${VAULT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(vault, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, VAULT_FILE);
}

const vault: VaultData = loadVault();

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const N = 16384;
  const r = 8;
  const p = 1;
  const derived = crypto.scryptSync(passcode, salt, 64, { N, r, p }).toString('hex');
  return `scrypt$${N}$${r}$${p}$${salt}$${derived}`;
}

function verifyPasscode(passcode: string, stored: string): boolean {
  try {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];
    if (!N || !r || !p || !salt || !expectedHex) return false;
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const derivedBuf = crypto.scryptSync(passcode, salt, expectedBuf.length, { N, r, p });
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', vault.hmacSecret)
    .update(sessionId)
    .digest('hex');
  return `${sessionId}.${sig}`;
}

function verifySignedToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sigHex] = parts;
  if (!/^[a-f0-9]{64}$/i.test(sessionId) || !/^[a-f0-9]{64}$/i.test(sigHex)) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', vault.hmacSecret)
    .update(sessionId)
    .digest('hex');
  const a = Buffer.from(sigHex, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;
  return sessionId;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function maskIp(ip: string): string {
  if (!ip || ip === 'unknown') return 'unknown';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip;
  }
  return ip.slice(0, 10) + '***';
}

function addAuditLog(
  event: AuditLogEntry['event'],
  ip: string,
  details: string
) {
  vault.auditLogs.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    event,
    ipMasked: maskIp(ip),
    details,
  });
  if (vault.auditLogs.length > 100) {
    vault.auditLogs = vault.auditLogs.slice(0, 100);
  }
}

function getIdleTimeoutMs(): number {
  return vault.idleTimeoutMinutes * 60 * 1000;
}

function pruneExpiredSessions(now = Date.now()) {
  const idleMs = getIdleTimeoutMs();
  let changed = false;
  for (const [sid, s] of Object.entries(vault.sessions)) {
    if (now > s.expiresAt || now - s.lastActivityAt > idleMs) {
      delete vault.sessions[sid];
      changed = true;
    }
  }
  if (changed) saveVault(vault);
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req);
  return cookies[COOKIE_NAME] || null;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return false;
}

function setSessionCookie(req: Request, res: Response, signedToken: string) {
  const secure = isHttpsRequest(req);
  res.cookie(COOKIE_NAME, signedToken, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: ABSOLUTE_SESSION_TTL_MS,
  });
}

function clearSessionCookie(req: Request, res: Response) {
  const secure = isHttpsRequest(req);
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  });
}

function getRateBucket(key: string, now: number): RateLimitBucket {
  let bucket = vault.rateLimits[key];
  if (!bucket) {
    bucket = {
      failedAttempts: 0,
      firstFailedAt: 0,
      lockedUntil: 0,
      totalLockouts: 0,
    };
    vault.rateLimits[key] = bucket;
  }
  // Reset expired attempt window if not locked
  if (
    bucket.lockedUntil <= now &&
    bucket.firstFailedAt > 0 &&
    now - bucket.firstFailedAt > ATTEMPT_WINDOW_MS
  ) {
    bucket.failedAttempts = 0;
    bucket.firstFailedAt = 0;
  }
  return bucket;
}

function recordFailedAttempt(key: string, ip: string, reason: string) {
  const now = Date.now();
  const bucket = getRateBucket(key, now);
  if (bucket.failedAttempts === 0) {
    bucket.firstFailedAt = now;
  }
  bucket.failedAttempts += 1;
  if (bucket.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    bucket.lockedUntil = now + LOCKOUT_DURATION_MS;
    bucket.totalLockouts += 1;
    addAuditLog(
      'LOCKOUT_TRIGGERED',
      ip,
      `${reason} — تم قفل المحاولات لمدة 15 دقيقة`
    );
  } else {
    addAuditLog(
      'LOGIN_FAILED',
      ip,
      `${reason} (محاولة ${bucket.failedAttempts}/${MAX_FAILED_ATTEMPTS})`
    );
  }
  saveVault(vault);
  return bucket;
}

interface AuthedRequest extends Request {
  adminSession?: AdminSession;
}

function resolveValidSession(req: Request): {
  session: AdminSession | null;
  reason?: 'missing' | 'invalid' | 'expired_idle' | 'expired_absolute';
} {
  const token = extractSessionToken(req);
  if (!token) return { session: null, reason: 'missing' };

  const sessionId = verifySignedToken(token);
  if (!sessionId) return { session: null, reason: 'invalid' };

  const session = vault.sessions[sessionId];
  if (!session) return { session: null, reason: 'invalid' };

  const now = Date.now();
  if (now > session.expiresAt) {
    delete vault.sessions[sessionId];
    saveVault(vault);
    return { session: null, reason: 'expired_absolute' };
  }

  const idleMs = getIdleTimeoutMs();
  if (now - session.lastActivityAt > idleMs) {
    delete vault.sessions[sessionId];
    addAuditLog(
      'SESSION_EXPIRED_IDLE',
      getClientIp(req),
      'تم إنهاء جلسة المسؤول تلقائياً بسبب عدم النشاط'
    );
    saveVault(vault);
    return { session: null, reason: 'expired_idle' };
  }

  return { session };
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const { session, reason } = resolveValidSession(req);
  if (!session) {
    clearSessionCookie(req, res);
    if (reason === 'expired_idle' || reason === 'expired_absolute') {
      res.status(401).json({
        ok: false,
        code: 'SESSION_EXPIRED',
        error: 'انتهت جلسة المسؤول تلقائياً بسبب عدم النشاط. يرجى إعادة تسجيل الدخول.',
      });
      return;
    }
    addAuditLog(
      'UNAUTHORIZED_ACCESS_BLOCKED',
      getClientIp(req),
      `محاولة استدعاء ${req.originalUrl} بدون جلسة مسؤول صالحة`
    );
    saveVault(vault);
    res.status(401).json({
      ok: false,
      code: 'UNAUTHORIZED',
      error: 'غير مصرح بالوصول. يتطلب التحقق من رمز المسؤول الرئيسي.',
    });
    return;
  }

  session.lastActivityAt = Date.now();
  saveVault(vault);
  req.adminSession = session;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Ensure upload storage exists and serve uploaded assets
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o755 });
  }

  // CORS support for Capacitor Android/iOS hybrid clients if VITE_API_BASE_URL is configured
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin.startsWith('http://localhost:') ||
        origin === 'capacitor://localhost')
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Basic security headers (do NOT set X-Frame-Options because preview runs in iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      fallthrough: false,
    })
  );

  // Never cache super-admin / admin API responses
  app.use(['/api/super-admin', '/api/admin'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // ==================== Image Upload Route ====================
  const ALLOWED_FOLDERS = new Set(['products', 'categories', 'banners', 'requests', 'avatars', 'reviews']);
  const MIME_EXT_MAP: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };

  app.post('/api/upload-image', (req: Request, res: Response) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
      const rawFolder = typeof req.body?.folder === 'string' ? req.body.folder.trim() : 'products';
      const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'products';

      const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
      if (!match) {
        res.status(400).json({ ok: false, error: 'صيغة الصورة غير مدعومة أو غير صالحة.' });
        return;
      }

      const mime = match[1].toLowerCase();
      const ext = MIME_EXT_MAP[mime];
      if (!ext) {
        res.status(400).json({ ok: false, error: 'نوع الصورة غير مسموح به.' });
        return;
      }

      const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ ok: false, error: 'حجم الصورة يتجاوز الحد الأقصى (5 ميجابايت).' });
        return;
      }

      const targetDir = path.join(UPLOADS_DIR, folder);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true, mode: 0o755 });
      }

      const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const filePath = path.join(targetDir, fileName);
      fs.writeFileSync(filePath, buffer, { mode: 0o644 });

      res.json({
        ok: true,
        url: `/uploads/${folder}/${fileName}`,
        size: buffer.length,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'تعذر حفظ الصورة على الخادم.' });
    }
  });

  // ==================== Super Admin Auth Routes ====================

  app.post('/api/super-admin/firebase-login', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const now = Date.now();
    pruneExpiredSessions(now);

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ ok: false, error: 'رمز التعريف الرقمي (Firebase ID Token) مفقود.' });
      return;
    }

    const payload = await verifyFirebaseIdToken(idToken, FIREBASE_PROJECT_ID);
    if (!payload || !payload.email || payload.email_verified !== true) {
      addAuditLog('UNAUTHORIZED_ACCESS_BLOCKED', ip, 'فشل التحقق المشفر أو عدم توثيق البريد من Firebase ID token');
      saveVault(vault);
      res.status(401).json({ ok: false, error: 'تعذر التحقق المشفر من هوية الحساب أو أن البريد غير موثّق عبر Firebase.' });
      return;
    }

    const userEmail = payload.email.trim().toLowerCase();
    const isPrimary = userEmail === PRIMARY_SUPER_ADMIN_EMAIL.toLowerCase();

    if (!isPrimary) {
      addAuditLog(
        'UNAUTHORIZED_ACCESS_BLOCKED',
        ip,
        `محاولة دخول مرفوضة لبوابة المسؤول الرئيسي عبر البريد: ${userEmail}`
      );
      saveVault(vault);
      res.status(403).json({
        ok: false,
        error: `صلاحيات المسؤول الرئيسي والأساسي حصرية لحساب المالك المعتمد (${PRIMARY_SUPER_ADMIN_EMAIL}).`,
      });
      return;
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    const idleTimeoutMs = getIdleTimeoutMs();
    const session: AdminSession = {
      id: sessionId,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: now + ABSOLUTE_SESSION_TTL_MS,
      ipMasked: maskIp(ip),
      userAgentShort: String(req.headers['user-agent'] || '').slice(0, 80),
      role: 'super_admin',
      email: userEmail,
      isPrimary: true,
    };
    vault.sessions[sessionId] = session;

    addAuditLog(
      'LOGIN_SUCCESS',
      ip,
      `تسجيل دخول موثّق للمسؤول الرئيسي والأساسي (${PRIMARY_SUPER_ADMIN_EMAIL}) عبر Firebase Auth`
    );
    saveVault(vault);

    const signedToken = signSessionId(sessionId);
    setSessionCookie(req, res, signedToken);

    res.json({
      ok: true,
      authenticated: true,
      token: signedToken,
      role: session.role,
      isPrimary: session.isPrimary,
      email: userEmail,
      expiresAt: session.expiresAt,
      idleTimeoutMs,
      idleExpiresAt: session.lastActivityAt + idleTimeoutMs,
      remainingIdleSeconds: Math.floor(idleTimeoutMs / 1000),
    });
  });

  app.post('/api/super-admin/login', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rateKey = `login:${ip}`;
    const now = Date.now();
    pruneExpiredSessions(now);

    const bucket = getRateBucket(rateKey, now);
    if (bucket.lockedUntil > now) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        ok: false,
        locked: true,
        retryAfterSeconds,
        remainingAttempts: 0,
        error: `تم إيقاف محاولات الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة. يرجى الانتظار ${Math.ceil(
          retryAfterSeconds / 60
        )} دقيقة.`,
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode || passcode.length > 256) {
      const updated = recordFailedAttempt(rateKey, ip, 'محاولة دخول برمز فارغ أو غير صالح');
      const locked = updated.lockedUntil > Date.now();
      const retryAfterSeconds = locked
        ? Math.max(1, Math.ceil((updated.lockedUntil - Date.now()) / 1000))
        : 0;
      if (locked) res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(locked ? 429 : 401).json({
        ok: false,
        locked,
        retryAfterSeconds,
        remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - updated.failedAttempts),
        error: locked
          ? 'تم إيقاف محاولات الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة.'
          : 'الرمز السري غير صحيح.',
      });
      return;
    }

    // Small constant-time pause to discourage rapid guessing
    await new Promise((resolve) => setTimeout(resolve, 220));

    const valid = verifyPasscode(passcode, vault.passcodeHash);
    if (!valid) {
      const updated = recordFailedAttempt(rateKey, ip, 'إدخال رمز مسؤول رئيسي خاطئ');
      const locked = updated.lockedUntil > Date.now();
      const retryAfterSeconds = locked
        ? Math.max(1, Math.ceil((updated.lockedUntil - Date.now()) / 1000))
        : 0;
      if (locked) {
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.status(429).json({
          ok: false,
          locked: true,
          retryAfterSeconds,
          remainingAttempts: 0,
          error:
            'تم تجاوز الحد المسموح من المحاولات الخاطئة. تم إيقاف الدخول مؤقتاً لمدة 15 دقيقة.',
        });
        return;
      }

      const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - updated.failedAttempts);
      res.status(401).json({
        ok: false,
        locked: false,
        remainingAttempts: remaining,
        error: `الرمز السري غير صحيح. المحاولات المتبقية قبل الإيقاف المؤقت: ${remaining}`,
      });
      return;
    }

    // Success: reset rate limiter for this IP and issue cryptographic session
    delete vault.rateLimits[rateKey];

    const sessionId = crypto.randomBytes(32).toString('hex');
    const idleTimeoutMs = getIdleTimeoutMs();
    const session: AdminSession = {
      id: sessionId,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: now + ABSOLUTE_SESSION_TTL_MS,
      ipMasked: maskIp(ip),
      userAgentShort: String(req.headers['user-agent'] || '').slice(0, 80),
      role: 'super_admin',
      isPrimary: true,
      email: PRIMARY_SUPER_ADMIN_EMAIL,
    };
    vault.sessions[sessionId] = session;
    addAuditLog('LOGIN_SUCCESS', ip, 'تسجيل دخول ناجح للمسؤول الرئيسي عبر الرمز السري');
    saveVault(vault);

    const signedToken = signSessionId(sessionId);
    setSessionCookie(req, res, signedToken);

    res.json({
      ok: true,
      authenticated: true,
      token: signedToken,
      role: 'super_admin',
      isPrimary: true,
      email: PRIMARY_SUPER_ADMIN_EMAIL,
      expiresAt: session.expiresAt,
      idleTimeoutMs,
      idleExpiresAt: session.lastActivityAt + idleTimeoutMs,
      remainingIdleSeconds: Math.floor(idleTimeoutMs / 1000),
    });
  });

  // Passive session check (does NOT extend lastActivityAt so idle timeout is strictly enforced!)
  app.get('/api/super-admin/session', (req: Request, res: Response) => {
    const { session, reason } = resolveValidSession(req);
    if (!session) {
      if (reason === 'expired_idle' || reason === 'expired_absolute') {
        clearSessionCookie(req, res);
      }
      res.json({
        ok: true,
        authenticated: false,
        primaryAdminEmail: PRIMARY_SUPER_ADMIN_EMAIL,
        expiredReason: reason === 'expired_idle' ? 'inactivity' : undefined,
      });
      return;
    }

    const now = Date.now();
    const idleTimeoutMs = getIdleTimeoutMs();
    const idleExpiresAt = session.lastActivityAt + idleTimeoutMs;
    const remainingIdleSeconds = Math.max(0, Math.floor((idleExpiresAt - now) / 1000));

    res.json({
      ok: true,
      authenticated: true,
      role: session.role || 'super_admin',
      isPrimary:
        session.isPrimary ??
        (session.email?.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL.toLowerCase()),
      email: session.email || PRIMARY_SUPER_ADMIN_EMAIL,
      primaryAdminEmail: PRIMARY_SUPER_ADMIN_EMAIL,
      expiresAt: session.expiresAt,
      idleTimeoutMs,
      idleExpiresAt,
      remainingIdleSeconds,
    });
  });

  // Explicit activity heartbeat called only on genuine user interaction
  app.post('/api/super-admin/activity', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const session = req.adminSession!;
    const idleTimeoutMs = getIdleTimeoutMs();
    const idleExpiresAt = session.lastActivityAt + idleTimeoutMs;
    res.json({
      ok: true,
      authenticated: true,
      idleTimeoutMs,
      idleExpiresAt,
      remainingIdleSeconds: Math.floor(idleTimeoutMs / 1000),
    });
  });

  app.post('/api/super-admin/logout', (req: Request, res: Response) => {
    const token = extractSessionToken(req);
    if (token) {
      const sessionId = verifySignedToken(token);
      if (sessionId && vault.sessions[sessionId]) {
        delete vault.sessions[sessionId];
        addAuditLog('LOGOUT', getClientIp(req), 'تسجيل خروج آمن للمسؤول الرئيسي');
        saveVault(vault);
      }
    }
    clearSessionCookie(req, res);
    res.json({ ok: true, authenticated: false });
  });

  app.post(
    '/api/super-admin/change-passcode',
    requireSuperAdmin,
    async (req: AuthedRequest, res: Response) => {
      const ip = getClientIp(req);
      const rateKey = `change:${ip}`;
      const now = Date.now();
      const bucket = getRateBucket(rateKey, now);

      if (bucket.lockedUntil > now) {
        const retryAfterSeconds = Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.status(429).json({
          ok: false,
          locked: true,
          retryAfterSeconds,
          error: 'تم إيقاف محاولات تغيير الرمز مؤقتاً بسبب تكرار إدخال الرمز الحالي الخاطئ.',
        });
        return;
      }

      const currentPasscode =
        typeof req.body?.currentPasscode === 'string' ? req.body.currentPasscode : '';
      const newPasscode =
        typeof req.body?.newPasscode === 'string' ? req.body.newPasscode : '';
      const confirmPasscode =
        typeof req.body?.confirmPasscode === 'string' ? req.body.confirmPasscode : '';

      if (!currentPasscode || !newPasscode || !confirmPasscode) {
        res.status(400).json({
          ok: false,
          error: 'يرجى تعبئة جميع الحقول المطلوبة.',
        });
        return;
      }

      if (newPasscode !== confirmPasscode) {
        res.status(400).json({
          ok: false,
          error: 'الرمز السري الجديد وتأكيده غير متطابقين.',
        });
        return;
      }

      if (newPasscode.length < 10 || newPasscode.length > 128) {
        res.status(400).json({
          ok: false,
          error: 'يجب أن يتكون الرمز السري الجديد من 10 أحرف على الأقل لحماية قوية.',
        });
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 220));

      if (!verifyPasscode(currentPasscode, vault.passcodeHash)) {
        const updated = recordFailedAttempt(
          rateKey,
          ip,
          'فشل التحقق من الرمز الحالي أثناء محاولة تغيير الرمز السري'
        );
        const locked = updated.lockedUntil > Date.now();
        res.status(locked ? 429 : 401).json({
          ok: false,
          locked,
          remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - updated.failedAttempts),
          error: locked
            ? 'تم إيقاف محاولات تغيير الرمز مؤقتاً لمدة 15 دقيقة.'
            : 'الرمز السري الحالي غير صحيح.',
        });
        return;
      }

      if (currentPasscode === newPasscode) {
        res.status(400).json({
          ok: false,
          error: 'الرمز السري الجديد يجب أن يختلف عن الرمز الحالي.',
        });
        return;
      }

      // Reset failure counter and rotate passcode hash + session token
      delete vault.rateLimits[rateKey];
      vault.passcodeHash = hashPasscode(newPasscode);

      const currentSession = req.adminSession!;
      const newSessionId = crypto.randomBytes(32).toString('hex');
      const idleTimeoutMs = getIdleTimeoutMs();

      // Invalidate all existing sessions (including old session ID) and issue a fresh rotated session
      vault.sessions = {
        [newSessionId]: {
          id: newSessionId,
          createdAt: now,
          lastActivityAt: now,
          expiresAt: now + ABSOLUTE_SESSION_TTL_MS,
          ipMasked: maskIp(ip),
          userAgentShort: currentSession.userAgentShort,
        },
      };

      addAuditLog(
        'PASSCODE_CHANGED',
        ip,
        'تم تغيير الرمز السري للمسؤول الرئيسي وتجديد الجلسة بنجاح'
      );
      saveVault(vault);

      const signedToken = signSessionId(newSessionId);
      setSessionCookie(req, res, signedToken);

      res.json({
        ok: true,
        token: signedToken,
        idleTimeoutMs,
        idleExpiresAt: now + idleTimeoutMs,
        message: 'تم تغيير الرمز السري بنجاح وإنهاء جميع الجلسات السابقة.',
      });
    }
  );

  // ==================== Protected Admin Security Routes ====================

  app.get(
    '/api/admin/security-overview',
    requireSuperAdmin,
    (req: AuthedRequest, res: Response) => {
      pruneExpiredSessions();
      const currentId = req.adminSession?.id;
      const activeSessions = Object.values(vault.sessions).map((s) => ({
        idPrefix: s.id.slice(0, 8),
        isCurrent: s.id === currentId,
        createdAt: new Date(s.createdAt).toISOString(),
        lastActivityAt: new Date(s.lastActivityAt).toISOString(),
        ipMasked: s.ipMasked,
        userAgentShort: s.userAgentShort,
      }));

      res.json({
        ok: true,
        idleTimeoutMinutes: vault.idleTimeoutMinutes,
        maxFailedAttempts: MAX_FAILED_ATTEMPTS,
        lockoutMinutes: Math.round(LOCKOUT_DURATION_MS / 60000),
        activeSessionsCount: activeSessions.length,
        activeSessions,
        auditLogs: vault.auditLogs.slice(0, 40),
      });
    }
  );

  app.post(
    '/api/admin/security-settings',
    requireSuperAdmin,
    (req: AuthedRequest, res: Response) => {
      const minutes = Number(req.body?.idleTimeoutMinutes);
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60) {
        res.status(400).json({
          ok: false,
          error: 'مدة عدم النشاط يجب أن تكون بين 1 و 60 دقيقة.',
        });
        return;
      }
      vault.idleTimeoutMinutes = Math.round(minutes);
      addAuditLog(
        'SECURITY_SETTINGS_UPDATED',
        getClientIp(req),
        `تعديل مهلة الخروج التلقائي إلى ${vault.idleTimeoutMinutes} دقيقة`
      );
      saveVault(vault);
      const idleTimeoutMs = getIdleTimeoutMs();
      res.json({
        ok: true,
        idleTimeoutMinutes: vault.idleTimeoutMinutes,
        idleTimeoutMs,
        idleExpiresAt: req.adminSession!.lastActivityAt + idleTimeoutMs,
      });
    }
  );

  app.post(
    '/api/admin/revoke-other-sessions',
    requireSuperAdmin,
    (req: AuthedRequest, res: Response) => {
      const current = req.adminSession!;
      const beforeCount = Object.keys(vault.sessions).length;
      vault.sessions = { [current.id]: current };
      const revokedCount = Math.max(0, beforeCount - 1);
      addAuditLog(
        'OTHER_SESSIONS_REVOKED',
        getClientIp(req),
        `تم إنهاء ${revokedCount} جلسة أخرى للمسؤول الرئيسي`
      );
      saveVault(vault);
      res.json({ ok: true, revokedCount });
    }
  );

  // Unknown /api/* endpoints return JSON 404 (never fall through to HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'نقطة النهاية غير موجودة.' });
  });

  // ==================== Frontend Serving (Vite Dev / Prod Dist) ====================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Waqza Store server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
