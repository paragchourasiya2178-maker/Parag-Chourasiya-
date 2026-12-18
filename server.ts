import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import firebaseConfig from './firebase-applet-config.json';
import {
  INITIAL_COMPANY_SETTINGS,
  INITIAL_CUSTOMERS,
  INITIAL_PRODUCTS,
  INITIAL_INVOICES,
  INITIAL_ESTIMATES,
  INITIAL_PAYMENTS,
  INITIAL_CROP_SCHEDULES,
  INITIAL_USERS,
  INITIAL_SALESMEN,
  INITIAL_FOLLOWUPS,
} from './src/data/initialData';
import type {
  User,
  UserRole,
  CompanySettings,
  Customer,
  Product,
  Invoice,
  Estimate,
  PaymentRecord,
  CropSchedule,
  Salesman,
  SalesFollowUp,
  SyncLog,
} from './src/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'realparag20@gmail.com').trim().toLowerCase();
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'erp-server-db.json');

interface ServerUser extends User {
  passwordHash?: string;
}

export interface ServerErpState {
  settings: CompanySettings;
  customers: Customer[];
  products: Product[];
  invoices: Invoice[];
  estimates: Estimate[];
  payments: PaymentRecord[];
  cropSchedules: CropSchedule[];
  salesmen: Salesman[];
  followUps: SalesFollowUp[];
  syncLogs: SyncLog[];
}

interface ServerDbPayload {
  users: ServerUser[];
  erp: ServerErpState;
  updatedAt: string;
}

interface SessionTokenPayload {
  sub: string;
  role: UserRole;
  loginId: string;
  email: string;
  exp: number;
}

interface AuthedRequest extends Request {
  authUser?: ServerUser;
}

const STAFF_ROLES: UserRole[] = ['SALES_MANAGER', 'STOREKEEPER', 'BILLING_STAFF', 'ACCOUNTANT'];

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signSessionToken(user: ServerUser): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    role: user.role,
    loginId: user.loginId,
    email: user.email,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!parsed?.sub || !parsed?.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(u: ServerUser): User {
  return {
    id: u.id,
    loginId: u.loginId,
    name: u.name,
    email: u.email,
    role: u.role,
    authType: u.authType,
    hasPassword: u.authType === 'EMAIL' ? undefined : Boolean(u.passwordHash),
    avatar: u.avatar,
    phone: u.phone,
    active: u.active,
  };
}

function createInitialDbState(): ServerDbPayload {
  return {
    users: INITIAL_USERS.map((u) => ({
      ...u,
      email: u.role === 'ADMIN' ? ADMIN_EMAIL : u.email,
      authType: u.role === 'ADMIN' ? 'EMAIL' : 'LOGIN_ID',
    })),
    erp: {
      settings: { ...INITIAL_COMPANY_SETTINGS },
      customers: [...INITIAL_CUSTOMERS],
      products: [...INITIAL_PRODUCTS],
      invoices: [...INITIAL_INVOICES],
      estimates: [...INITIAL_ESTIMATES],
      payments: [...INITIAL_PAYMENTS],
      cropSchedules: [...INITIAL_CROP_SCHEDULES],
      salesmen: [...INITIAL_SALESMEN],
      followUps: [...INITIAL_FOLLOWUPS],
      syncLogs: [
        {
          id: 'SYNC-001',
          timestamp: new Date().toISOString(),
          action: 'SYNC_ALL',
          details: 'Online Cloud Server Database Initialized',
          status: 'SUCCESS',
        },
      ],
    },
    updatedAt: new Date().toISOString(),
  };
}

function loadServerDb(): ServerDbPayload {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as ServerDbPayload;
      if (parsed && Array.isArray(parsed.users) && parsed.erp) {
        // Ensure primary Admin always reflects configured ADMIN_EMAIL and EMAIL auth
        const adminIdx = parsed.users.findIndex((u) => u.id === 'USR-001' || u.role === 'ADMIN');
        if (adminIdx >= 0) {
          parsed.users[adminIdx] = {
            ...parsed.users[adminIdx],
            id: 'USR-001',
            loginId: 'ADMIN',
            email: ADMIN_EMAIL,
            role: 'ADMIN',
            authType: 'EMAIL',
            active: true,
          };
          delete parsed.users[adminIdx].passwordHash;
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read server DB file, initializing fresh store:', err);
  }
  const initial = createInitialDbState();
  saveServerDb(initial);
  return initial;
}

function saveServerDb(state: ServerDbPayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state.updatedAt = new Date().toISOString();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let dbState: ServerDbPayload = loadServerDb();

async function verifyFirebaseIdToken(idToken: string): Promise<{ email: string; emailVerified: boolean; name?: string }> {
  const apiKey = firebaseConfig?.apiKey;
  if (!apiKey) {
    throw new Error('Firebase API key not configured.');
  }

  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Invalid Google authentication token: ${errText}`);
  }

  const data = (await res.json()) as {
    users?: Array<{ email?: string; emailVerified?: boolean; displayName?: string }>;
  };
  const fbUser = data.users?.[0];
  if (!fbUser?.email) {
    throw new Error('No verified email returned by Google authentication.');
  }
  return {
    email: fbUser.email.trim().toLowerCase(),
    emailVerified: Boolean(fbUser.emailVerified),
    name: fbUser.displayName,
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in online.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }

  const user = dbState.users.find((u) => u.id === payload.sub);
  if (!user || !user.active) {
    return res.status(403).json({ error: 'User account is inactive or no longer exists.' });
  }

  req.authUser = user;
  next();
}

function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({ error: 'Permission denied for your account role.' });
    }
    next();
  };
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '15mb' }));

  // Initialize Gemini API lazily on server
  let aiClient: GoogleGenAI | null = null;
  function getAiClient() {
    if (!aiClient && process.env.GEMINI_API_KEY) {
      aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return aiClient;
  }

  // Public Health Check (used by online-only guard)
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      onlineOnly: true,
      app: 'MICRO CROP SCIENCE',
      version: '2.0',
      serverTime: new Date().toISOString(),
    });
  });

  // Admin Login via Email (verified Google Firebase ID Token)
  app.post('/api/auth/admin-google', async (req, res) => {
    try {
      const { idToken } = req.body as { idToken?: unknown };
      if (typeof idToken !== 'string' || idToken.trim().length < 20) {
        return res.status(400).json({ error: 'Missing Google verification token.' });
      }

      const verified = await verifyFirebaseIdToken(idToken.trim());
      if (!verified.emailVerified) {
        return res.status(403).json({ error: 'Google email address must be verified.' });
      }

      if (verified.email !== ADMIN_EMAIL) {
        return res.status(403).json({
          error: `Access denied. Only the authorized Admin email (${ADMIN_EMAIL}) can sign in as Admin.`,
        });
      }

      let adminUser = dbState.users.find((u) => u.role === 'ADMIN');
      if (!adminUser) {
        adminUser = {
          id: 'USR-001',
          loginId: 'ADMIN',
          name: verified.name || 'Admin',
          email: ADMIN_EMAIL,
          role: 'ADMIN',
          authType: 'EMAIL',
          active: true,
        };
        dbState.users.unshift(adminUser);
      } else if (verified.name && adminUser.name === 'Parag (Admin)') {
        adminUser.name = verified.name;
      }
      saveServerDb(dbState);

      const token = signSessionToken(adminUser);
      return res.json({ token, user: sanitizeUser(adminUser) });
    } catch (err) {
      console.error('Admin Google auth failed:', err);
      return res.status(401).json({ error: 'Google Admin verification failed. Please try again.' });
    }
  });

  // Staff Login via Login ID + Password
  app.post('/api/auth/staff-login', (req, res) => {
    const { loginId, password } = req.body as { loginId?: unknown; password?: unknown };
    if (typeof loginId !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Login ID and Password are required.' });
    }

    const normalizedId = loginId.trim().toLowerCase();
    if (!normalizedId || !password) {
      return res.status(400).json({ error: 'Login ID and Password are required.' });
    }

    const user = dbState.users.find((u) => u.loginId.trim().toLowerCase() === normalizedId);
    if (!user) {
      return res.status(401).json({ error: 'Invalid Login ID or Password.' });
    }

    if (user.role === 'ADMIN' || user.authType === 'EMAIL') {
      return res.status(403).json({
        error: 'Admin must sign in using the Admin Email tab.',
      });
    }

    if (!user.active) {
      return res.status(403).json({ error: 'This user account is deactivated. Contact Admin.' });
    }

    if (!user.passwordHash) {
      return res.status(403).json({
        error: `Password not set yet for ${user.loginId}. Ask Admin (${ADMIN_EMAIL}) to set your password in User Admin.`,
      });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid Login ID or Password.' });
    }

    const token = signSessionToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  });

  // Current Authenticated User
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    return res.json({ user: sanitizeUser(req.authUser!) });
  });

  // User Management (Admin Only)
  app.get('/api/users', requireAuth, requireRole(['ADMIN']), (_req, res) => {
    return res.json({ users: dbState.users.map(sanitizeUser) });
  });

  app.post('/api/users', requireAuth, requireRole(['ADMIN']), (req, res) => {
    const { name, loginId, password, role, phone, email } = req.body as {
      name?: unknown;
      loginId?: unknown;
      password?: unknown;
      role?: unknown;
      phone?: unknown;
      email?: unknown;
    };

    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (typeof loginId !== 'string' || !/^[A-Za-z0-9_-]{3,32}$/.test(loginId.trim())) {
      return res.status(400).json({
        error: 'Login ID must be 3–32 characters using only letters, numbers, dashes, or underscores.',
      });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (typeof role !== 'string' || !STAFF_ROLES.includes(role as UserRole)) {
      return res.status(400).json({
        error: 'Only staff roles (Sales Manager, Storekeeper, Billing Staff, Accountant) can use Login ID & Password.',
      });
    }

    const cleanLoginId = loginId.trim().toUpperCase();
    const duplicate = dbState.users.some((u) => u.loginId.trim().toLowerCase() === cleanLoginId.toLowerCase());
    if (duplicate) {
      return res.status(409).json({ error: `Login ID "${cleanLoginId}" is already in use.` });
    }

    const newUser: ServerUser = {
      id: `USR-${Date.now().toString().slice(-5)}`,
      loginId: cleanLoginId,
      name: name.trim(),
      email: typeof email === 'string' ? email.trim() : '',
      role: role as UserRole,
      authType: 'LOGIN_ID',
      phone: typeof phone === 'string' ? phone.trim() : '',
      active: true,
      passwordHash: hashPassword(password),
    };

    dbState.users.push(newUser);
    saveServerDb(dbState);

    return res.status(201).json({
      user: sanitizeUser(newUser),
      users: dbState.users.map(sanitizeUser),
    });
  });

  app.put('/api/users/:id', requireAuth, requireRole(['ADMIN']), (req, res) => {
    const targetId = req.params.id;
    const idx = dbState.users.findIndex((u) => u.id === targetId);
    if (idx < 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const existing = dbState.users[idx];
    const { name, loginId, password, role, phone, email, active } = req.body as {
      name?: unknown;
      loginId?: unknown;
      password?: unknown;
      role?: unknown;
      phone?: unknown;
      email?: unknown;
      active?: unknown;
    };

    if (existing.role === 'ADMIN') {
      // Admin only updates display name / phone; email & active status are locked
      if (typeof name === 'string' && name.trim().length >= 2) {
        existing.name = name.trim();
      }
      if (typeof phone === 'string') {
        existing.phone = phone.trim();
      }
      dbState.users[idx] = existing;
      saveServerDb(dbState);
      return res.json({ user: sanitizeUser(existing), users: dbState.users.map(sanitizeUser) });
    }

    if (typeof name === 'string' && name.trim().length >= 2) {
      existing.name = name.trim();
    }
    if (typeof email === 'string') {
      existing.email = email.trim();
    }
    if (typeof phone === 'string') {
      existing.phone = phone.trim();
    }
    if (typeof active === 'boolean') {
      existing.active = active;
    }
    if (typeof role === 'string' && STAFF_ROLES.includes(role as UserRole)) {
      existing.role = role as UserRole;
    }
    if (typeof loginId === 'string' && loginId.trim().length > 0) {
      const cleanId = loginId.trim().toUpperCase();
      if (!/^[A-Za-z0-9_-]{3,32}$/.test(cleanId)) {
        return res.status(400).json({
          error: 'Login ID must be 3–32 characters using only letters, numbers, dashes, or underscores.',
        });
      }
      const conflict = dbState.users.some(
        (u) => u.id !== targetId && u.loginId.trim().toLowerCase() === cleanId.toLowerCase()
      );
      if (conflict) {
        return res.status(409).json({ error: `Login ID "${cleanId}" is already in use.` });
      }
      existing.loginId = cleanId;
    }
    if (typeof password === 'string' && password.length > 0) {
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      existing.passwordHash = hashPassword(password);
    }

    dbState.users[idx] = existing;
    saveServerDb(dbState);
    return res.json({ user: sanitizeUser(existing), users: dbState.users.map(sanitizeUser) });
  });

  // Online ERP State (Load full synchronized cloud database)
  app.get('/api/erp/state', requireAuth, (req: AuthedRequest, res) => {
    const users =
      req.authUser!.role === 'ADMIN'
        ? dbState.users.map(sanitizeUser)
        : [sanitizeUser(req.authUser!)];
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ erp: dbState.erp, users, updatedAt: dbState.updatedAt });
  });

  // Online ERP Sync (Persist mutations across PC & Android with RBAC checks)
  app.post('/api/erp/sync', requireAuth, (req: AuthedRequest, res) => {
    const { action, erp } = req.body as { action?: string; erp?: Partial<ServerErpState> };
    const role = req.authUser!.role;

    if (!erp || typeof erp !== 'object') {
      return res.status(400).json({ error: 'Invalid sync payload.' });
    }

    // Strict Admin-only operations
    if ((action === 'SETTINGS_SAVE' || action === 'IMPORT_BACKUP' || action === 'RESET_DEMO') && role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only Admin can modify company settings or restore/reset the database.' });
    }

    if (action === 'RESET_DEMO') {
      const fresh = createInitialDbState();
      dbState.erp = fresh.erp;
      saveServerDb(dbState);
      return res.json({ status: 'ok', syncedAt: dbState.updatedAt, erp: dbState.erp });
    }

    if (Array.isArray(erp.customers)) dbState.erp.customers = erp.customers;
    if (Array.isArray(erp.products)) dbState.erp.products = erp.products;
    if (Array.isArray(erp.invoices)) dbState.erp.invoices = erp.invoices;
    if (Array.isArray(erp.estimates)) dbState.erp.estimates = erp.estimates;
    if (Array.isArray(erp.payments)) dbState.erp.payments = erp.payments;
    if (Array.isArray(erp.cropSchedules)) dbState.erp.cropSchedules = erp.cropSchedules;
    if (Array.isArray(erp.salesmen)) dbState.erp.salesmen = erp.salesmen;
    if (Array.isArray(erp.followUps)) dbState.erp.followUps = erp.followUps;
    if (Array.isArray(erp.syncLogs)) dbState.erp.syncLogs = erp.syncLogs.slice(0, 100);
    if (erp.settings && role === 'ADMIN') {
      dbState.erp.settings = erp.settings;
    }

    saveServerDb(dbState);
    return res.json({
      status: 'ok',
      syncedAt: dbState.updatedAt,
      erp: dbState.erp,
    });
  });

  // AI Seasonal Crop & Pesticide Advisor API (Authenticated)
  app.post('/api/gemini-crop-advisor', requireAuth, async (req, res) => {
    try {
      const { cropName, season, symptomsOrTarget, district } = req.body;
      const ai = getAiClient();

      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key missing on server',
          useFallback: true,
        });
      }

      const prompt = `
You are an expert Chief Agronomist and Plant Protection Specialist for MICRO CROP SCIENCE (Agricultural Inputs & Crop Health Care Manufacturer).
A distributor/farmer is requesting a seasonal pest & fertilizer recommendation with the following details:
- Crop Name: ${cropName || 'General Crop'}
- Season / Stage: ${season || 'Current Season'}
- Pest / Symptoms / Need: ${symptomsOrTarget || 'General Health Booster'}
- Region / District: ${district || 'Gujarat / Maharashtra'}

Respond ONLY with a JSON object containing:
{
  "recommendation": "Short clear summary of diagnosis and treatment plan",
  "recommendedProducts": ["List of product names like Micro Crop Humic Gold Power, CropGuard Chlorpyrifos 50% EC, TriGuard Hexaconazole 5% EC, NitroPlus Bio NPK Consortium, MicroChelate Zinc Sulphate 33%"],
  "dosageInstructions": "Exact recommended dosage per acre and litres of water",
  "safetyPrecautions": ["List of 2-3 vital spray safety precautions"],
  "preventiveTips": "Key cultural practice to prevent recurrence"
}
Do not wrap in markdown block. Return clean JSON only.
`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const text = response.text || '';
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);
      return res.json(parsed);
    } catch (error) {
      console.error('Error in /api/gemini-crop-advisor:', error);
      return res.status(500).json({ error: 'Failed to generate advice', useFallback: true });
    }
  });

  // Legacy /api/sync compatibility (authenticated)
  app.post('/api/sync', requireAuth, (req: AuthedRequest, res) => {
    const { action } = req.body as { action?: string };
    res.json({
      status: 'success',
      syncedAt: new Date().toISOString(),
      message: `Server synchronized action: ${action || 'SYNC'} by ${req.authUser?.loginId}`,
    });
  });

  // Vite development middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MICRO CROP SCIENCE Online Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
