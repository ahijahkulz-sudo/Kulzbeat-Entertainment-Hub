import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf8'),
) as FirebaseAppletConfig;

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const FIRESTORE_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'ahijahkulz@gmail.com';
const SERVER_SIGNING_SECRET =
  process.env.SERVER_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const STORAGE_PUBLIC_DIR = path.resolve(STORAGE_ROOT, 'public');
const STORAGE_PRIVATE_DIR = path.resolve(STORAGE_ROOT, 'private_masters');
const PUBLIC_SAMPLES_DIR = path.resolve(process.cwd(), 'public', 'samples');

fs.mkdirSync(STORAGE_PUBLIC_DIR, { recursive: true });
fs.mkdirSync(STORAGE_PRIVATE_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 250 * 1024 * 1024, // 250 MB hard memory ceiling; configurable caps enforced per asset type
  },
});

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]{1,180}$/;

function isSafePathInside(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase + path.sep);
}

function sanitizeFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const base = path
    .basename(originalName, path.extname(originalName))
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'audio';
  return `${base}${ext}`;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 20 ? token : null;
}

async function verifyCaller(req: Request): Promise<{ token: string; user: DecodedIdToken } | null> {
  const token = extractBearerToken(req);
  if (!token) {
    return null;
  }
  try {
    const user = await adminAuth.verifyIdToken(token);
    return { token, user };
  } catch {
    return null;
  }
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function decodeFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue.fields || {};
    for (const [key, inner] of Object.entries(fields)) {
      out[key] = decodeFirestoreValue(inner);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDocument(raw: {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (raw.name) {
    const parts = raw.name.split('/');
    out.id = parts[parts.length - 1];
  }
  if (raw.fields) {
    for (const [key, val] of Object.entries(raw.fields)) {
      out[key] = decodeFirestoreValue(val);
    }
  }
  return out;
}

async function fetchFirestoreDoc(
  collectionPath: string,
  docId: string,
  bearerToken: string,
): Promise<Record<string, unknown> | null> {
  const encodedDb = encodeURIComponent(FIRESTORE_DB_ID);
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodedDb}/documents/${collectionPath}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
    },
  });
  if (res.status === 404 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Firestore REST error (${res.status})`);
  }
  const data = (await res.json()) as {
    name?: string;
    fields?: Record<string, FirestoreValue>;
  };
  return decodeFirestoreDocument(data);
}

async function isCallerAdmin(user: DecodedIdToken, token: string): Promise<boolean> {
  if (user.email === BOOTSTRAP_SUPER_ADMIN_EMAIL && user.email_verified === true) {
    return true;
  }
  if (user.email_verified !== true) {
    return false;
  }
  const adminDoc = await fetchFirestoreDoc('admins', user.uid, token);
  return Boolean(adminDoc);
}

async function isCallerApprovedProducerOrAdmin(
  user: DecodedIdToken,
  token: string,
): Promise<boolean> {
  if (await isCallerAdmin(user, token)) {
    return true;
  }
  if (user.email_verified !== true) {
    return false;
  }
  const producerDoc = await fetchFirestoreDoc('producerProfiles', user.uid, token);
  const userDoc = await fetchFirestoreDoc('users', user.uid, token);
  return (
    Boolean(producerDoc) &&
    producerDoc?.status === 'approved' &&
    userDoc?.status !== 'suspended'
  );
}

async function isCallerModeratorOrAdmin(user: DecodedIdToken, token: string): Promise<boolean> {
  if (await isCallerAdmin(user, token)) {
    return true;
  }
  if (user.email_verified !== true) {
    return false;
  }
  const modDoc = await fetchFirestoreDoc('communityModerators', user.uid, token).catch(() => null);
  return Boolean(modDoc);
}

async function isCallerActiveCommunityMember(
  user: DecodedIdToken,
  token: string,
): Promise<{ active: boolean; reason?: string }> {
  if (user.email_verified !== true) {
    return { active: false, reason: 'Please verify your email address before posting.' };
  }
  const [userDoc, commProfile] = await Promise.all([
    fetchFirestoreDoc('users', user.uid, token).catch(() => null),
    fetchFirestoreDoc('communityMemberProfiles', user.uid, token).catch(() => null),
  ]);
  if (userDoc?.status === 'suspended') {
    return { active: false, reason: 'Your Kulzbeat account is currently suspended.' };
  }
  if (commProfile?.communityStatus === 'suspended') {
    return { active: false, reason: 'Your community account is suspended by moderation.' };
  }
  if (commProfile?.communityStatus === 'restricted') {
    return { active: false, reason: 'Your community posting privileges are currently restricted.' };
  }
  return { active: true };
}

async function queryUserCommunityPosts(
  uid: string,
  bearerToken: string,
): Promise<Array<Record<string, unknown>>> {
  const encodedDb = encodeURIComponent(FIRESTORE_DB_ID);
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodedDb}/documents:runQuery`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${bearerToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'communityPosts' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'authorUid' },
            op: 'EQUAL',
            value: { stringValue: uid },
          },
        },
        limit: 100,
      },
    }),
  });
  if (!res.ok) {
    return [];
  }
  const rows = (await res.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;
  return rows
    .filter((row) => Boolean(row.document))
    .map((row) => decodeFirestoreDocument(row.document!));
}

function signHmac(payload: string): string {
  return crypto
    .createHmac('sha256', SERVER_SIGNING_SECRET)
    .update(payload)
    .digest('hex');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.mp3') return 'audio/mpeg';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.zip') return 'application/zip';
  return 'application/octet-stream';
}

interface CheckoutRequestItem {
  productId: string;
  licenceId: string;
}

interface ProductLicenceOption {
  licenceId: string;
  name: string;
  priceCents: number;
  currency?: string;
  isExclusive: boolean;
  includedFormats?: string;
  streamLimit?: string;
  distributionLimit?: string;
  usageTerms?: string;
  enabled?: boolean;
}

async function bootstrapServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/marketplace/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      paymentProviders: {
        paystack: Boolean(process.env.PAYSTACK_SECRET_KEY),
        stripe: Boolean(process.env.STRIPE_SECRET_KEY),
      },
      storageReady: true,
    });
  });

  app.post(
    '/api/marketplace/upload',
    upload.single('file'),
    async (req: Request, res: Response) => {
      try {
        const caller = await verifyCaller(req);
        if (!caller) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }
        const allowed = await isCallerApprovedProducerOrAdmin(caller.user, caller.token);
        if (!allowed) {
          res.status(403).json({
            error: 'Only approved producers or administrators may upload marketplace media.',
          });
          return;
        }

        const kind = String(req.body?.kind || '');
        if (!['artwork', 'preview', 'master'].includes(kind)) {
          res.status(400).json({ error: 'Invalid upload kind.' });
          return;
        }
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'No file attached.' });
          return;
        }

        const settingsDoc = await fetchFirestoreDoc(
          'siteContent',
          'marketplaceSettings',
          caller.token,
        ).catch(() => null);
        const maxArtworkMb = Number(settingsDoc?.maxArtworkSizeMb) || 10;
        const maxPreviewMb = Number(settingsDoc?.maxPreviewSizeMb) || 25;
        const maxMasterMb = Number(settingsDoc?.maxMasterSizeMb) || 250;

        const fileSizeMb = Number((file.size / (1024 * 1024)).toFixed(2));
        const ext = path.extname(file.originalname).toLowerCase();

        if (kind === 'artwork') {
          if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            res.status(400).json({ error: 'Artwork must be JPG, PNG, or WEBP.' });
            return;
          }
          if (fileSizeMb > maxArtworkMb) {
            res.status(400).json({ error: `Artwork exceeds ${maxArtworkMb} MB limit.` });
            return;
          }
        } else if (kind === 'preview') {
          if (!['.mp3', '.wav'].includes(ext)) {
            res.status(400).json({ error: 'Audio preview must be MP3 or WAV.' });
            return;
          }
          if (fileSizeMb > maxPreviewMb) {
            res.status(400).json({ error: `Preview exceeds ${maxPreviewMb} MB limit.` });
            return;
          }
        } else {
          if (!['.mp3', '.wav', '.zip'].includes(ext)) {
            res.status(400).json({ error: 'Deliverable master must be WAV, MP3, or ZIP stems.' });
            return;
          }
          if (fileSizeMb > maxMasterMb) {
            res.status(400).json({ error: `Master deliverable exceeds ${maxMasterMb} MB limit.` });
            return;
          }
        }

        const uid = caller.user.uid;
        if (!SAFE_ID_REGEX.test(uid)) {
          res.status(400).json({ error: 'Invalid user identifier.' });
          return;
        }

        const uniqueFilename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${sanitizeFilename(file.originalname)}`;
        if (kind === 'master') {
          const userDir = path.resolve(STORAGE_PRIVATE_DIR, uid);
          fs.mkdirSync(userDir, { recursive: true });
          const destPath = path.resolve(userDir, uniqueFilename);
          if (!isSafePathInside(STORAGE_PRIVATE_DIR, destPath)) {
            res.status(400).json({ error: 'Invalid storage path.' });
            return;
          }
          fs.writeFileSync(destPath, file.buffer);
          res.json({
            masterFileKey: `${uid}/${uniqueFilename}`,
            sizeMb: fileSizeMb,
            format: ext.replace('.', '').toUpperCase(),
          });
          return;
        }

        const userPublicDir = path.resolve(STORAGE_PUBLIC_DIR, uid);
        fs.mkdirSync(userPublicDir, { recursive: true });
        const destPublicPath = path.resolve(userPublicDir, uniqueFilename);
        if (!isSafePathInside(STORAGE_PUBLIC_DIR, destPublicPath)) {
          res.status(400).json({ error: 'Invalid public path.' });
          return;
        }
        fs.writeFileSync(destPublicPath, file.buffer);
        res.json({
          url: `/api/marketplace/media/${encodeURIComponent(uid)}/${encodeURIComponent(uniqueFilename)}`,
          sizeMb: fileSizeMb,
        });
      } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'Upload failed.' });
      }
    },
  );

  app.get('/api/marketplace/media/:uid/:filename', (req: Request, res: Response) => {
    const uid = String(req.params.uid || '');
    const filename = String(req.params.filename || '');
    if (!SAFE_ID_REGEX.test(uid) || !SAFE_FILENAME_REGEX.test(filename)) {
      res.status(400).json({ error: 'Invalid media parameters.' });
      return;
    }
    const targetPath = path.resolve(STORAGE_PUBLIC_DIR, uid, filename);
    if (!isSafePathInside(STORAGE_PUBLIC_DIR, targetPath) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    res.setHeader('Content-Type', getMimeType(filename));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  app.post('/api/marketplace/checkout/prepare-and-verify', async (req: Request, res: Response) => {
    try {
      const caller = await verifyCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Please sign in to complete checkout.' });
        return;
      }
      if (caller.user.email_verified !== true) {
        res.status(403).json({ error: 'Please verify your email address before purchasing.' });
        return;
      }

      const rawItems = Array.isArray(req.body?.items) ? (req.body.items as CheckoutRequestItem[]) : [];
      if (rawItems.length === 0 || rawItems.length > 50) {
        res.status(400).json({ error: 'Cart must contain between 1 and 50 items.' });
        return;
      }

      const paymentMethod = String(req.body?.paymentMethod || 'test_verification');
      if (!['paystack', 'stripe', 'test_verification'].includes(paymentMethod)) {
        res.status(400).json({ error: 'Unsupported payment method.' });
        return;
      }
      const paymentReference = String(req.body?.paymentReference || '').trim();

      const settingsDoc = await fetchFirestoreDoc(
        'siteContent',
        'marketplaceSettings',
        caller.token,
      ).catch(() => null);
      const commissionRatePercent =
        typeof settingsDoc?.commissionRatePercent === 'number' &&
        settingsDoc.commissionRatePercent >= 0 &&
        settingsDoc.commissionRatePercent <= 90
          ? settingsDoc.commissionRatePercent
          : 20;

      const verifiedItems: Array<{
        productId: string;
        productTitle: string;
        producerUid: string;
        producerName: string;
        artworkUrl: string;
        masterFileKey: string;
        masterFormat: string;
        licenceId: string;
        licenceName: string;
        isExclusive: boolean;
        usageTerms: string;
        currency: string;
        priceCents: number;
        commissionCents: number;
        producerNetCents: number;
        entitlementSignature: string;
      }> = [];

      const orderNumber = `KB-ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      let orderCurrency = '';
      let subtotalCents = 0;
      let platformCommissionCents = 0;

      for (const reqItem of rawItems) {
        const productId = String(reqItem?.productId || '');
        const licenceId = String(reqItem?.licenceId || '');
        if (!SAFE_ID_REGEX.test(productId) || !licenceId) {
          res.status(400).json({ error: 'Invalid product or licence selection in cart.' });
          return;
        }

        const product = await fetchFirestoreDoc('marketplaceProducts', productId, caller.token);
        if (!product || product.status !== 'approved' || product.isPublished !== true) {
          res.status(400).json({ error: 'One or more beats are no longer published.' });
          return;
        }

        const licenceOptions = Array.isArray(product.licenceOptions)
          ? (product.licenceOptions as ProductLicenceOption[])
          : [];
        const selectedLicence = licenceOptions.find(
          (opt) => opt.licenceId === licenceId && opt.enabled !== false,
        );
        if (!selectedLicence) {
          res.status(400).json({
            error: `Selected licence tier is unavailable for "${String(product.title || productId)}".`,
          });
          return;
        }

        if (selectedLicence.isExclusive && product.exclusiveSold === true) {
          res.status(409).json({
            error: `Exclusive rights for "${String(product.title || 'this beat')}" have already been sold.`,
          });
          return;
        }

        const currency = String(selectedLicence.currency || product.currency || 'USD');
        if (!orderCurrency) {
          orderCurrency = currency;
        } else if (orderCurrency !== currency) {
          res.status(400).json({
            error: 'All items in a single checkout must share the same currency.',
          });
          return;
        }

        const priceCents = Math.round(Number(selectedLicence.priceCents));
        if (!Number.isFinite(priceCents) || priceCents < 100) {
          res.status(400).json({ error: 'Invalid pricing configuration on selected beat.' });
          return;
        }

        const commissionCents = Math.round((priceCents * commissionRatePercent) / 100);
        const producerNetCents = priceCents - commissionCents;
        subtotalCents += priceCents;
        platformCommissionCents += commissionCents;

        const entitlementSignature = signHmac(
          `${orderNumber}|${caller.user.uid}|${productId}|${String(product.producerUid)}|${selectedLicence.name}|${priceCents}`,
        );

        verifiedItems.push({
          productId,
          productTitle: String(product.title || 'Untitled Beat'),
          producerUid: String(product.producerUid || ''),
          producerName: String(product.producerName || 'Kulzbeat Producer'),
          artworkUrl: String(product.artworkUrl || ''),
          masterFileKey: String(product.masterFileKey || ''),
          masterFormat: String(product.masterFormat || 'WAV + MP3'),
          licenceId: selectedLicence.licenceId,
          licenceName: selectedLicence.name,
          isExclusive: Boolean(selectedLicence.isExclusive),
          usageTerms: String(
            selectedLicence.usageTerms ||
              'Standard Kulzbeat Marketplace digital licence terms apply.',
          ),
          currency,
          priceCents,
          commissionCents,
          producerNetCents,
          entitlementSignature,
        });
      }

      let paymentMode: 'live_verified' | 'sandbox_verified' = 'sandbox_verified';
      let verifiedReference =
        paymentReference || `SANDBOX-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

      if (paymentMethod === 'paystack' && process.env.PAYSTACK_SECRET_KEY) {
        if (!paymentReference) {
          res.status(400).json({ error: 'Paystack transaction reference required.' });
          return;
        }
        const verifyRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(paymentReference)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            },
          },
        );
        const verifyJson = (await verifyRes.json()) as {
          status?: boolean;
          data?: { status?: string; amount?: number; currency?: string };
        };
        if (
          !verifyRes.ok ||
          !verifyJson.status ||
          verifyJson.data?.status !== 'success' ||
          Number(verifyJson.data?.amount) < subtotalCents
        ) {
          res.status(402).json({ error: 'Paystack payment verification failed.' });
          return;
        }
        paymentMode = 'live_verified';
      } else if (paymentMethod === 'stripe' && process.env.STRIPE_SECRET_KEY) {
        if (!paymentReference) {
          res.status(400).json({ error: 'Stripe payment intent ID required.' });
          return;
        }
        const verifyRes = await fetch(
          `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentReference)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
            },
          },
        );
        const verifyJson = (await verifyRes.json()) as {
          status?: string;
          amount_received?: number;
        };
        if (
          !verifyRes.ok ||
          verifyJson.status !== 'succeeded' ||
          Number(verifyJson.amount_received) < subtotalCents
        ) {
          res.status(402).json({ error: 'Stripe payment verification failed.' });
          return;
        }
        paymentMode = 'live_verified';
      } else {
        verifiedReference = `SANDBOX-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
        paymentMode = 'sandbox_verified';
      }

      const paymentReceiptSignature = signHmac(
        `${orderNumber}|${caller.user.uid}|${subtotalCents}|${platformCommissionCents}|${verifiedReference}`,
      );

      res.json({
        orderNumber,
        currency: orderCurrency || 'USD',
        subtotalCents,
        platformCommissionCents,
        commissionRatePercent,
        paymentMethod: paymentMode === 'live_verified' ? paymentMethod : 'test_verification',
        paymentMode,
        providerReference: verifiedReference,
        paymentReceiptSignature,
        items: verifiedItems,
      });
    } catch (error) {
      console.error('Checkout verify error:', error);
      res.status(500).json({ error: 'Checkout verification failed.' });
    }
  });

  app.post('/api/marketplace/download', async (req: Request, res: Response) => {
    try {
      const caller = await verifyCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Authentication required to download purchased files.' });
        return;
      }

      const downloadId = String(req.body?.downloadId || '');
      if (!SAFE_ID_REGEX.test(downloadId)) {
        res.status(400).json({ error: 'Invalid download identifier.' });
        return;
      }

      const entitlement = await fetchFirestoreDoc('downloads', downloadId, caller.token);
      if (!entitlement) {
        res.status(404).json({ error: 'Download entitlement not found.' });
        return;
      }

      const isAdmin = await isCallerAdmin(caller.user, caller.token);
      if (entitlement.buyerUid !== caller.user.uid && !isAdmin) {
        res.status(403).json({ error: 'You do not own this download entitlement.' });
        return;
      }
      if (entitlement.revoked === true) {
        res.status(403).json({ error: 'This download entitlement has been revoked.' });
        return;
      }

      const orderId = String(entitlement.orderId || '');
      if (!SAFE_ID_REGEX.test(orderId)) {
        res.status(400).json({ error: 'Invalid linked order.' });
        return;
      }
      const orderDoc = await fetchFirestoreDoc('orders', orderId, caller.token);
      if (!orderDoc || orderDoc.paymentStatus === 'refunded' || orderDoc.paymentStatus === 'failed') {
        res.status(403).json({ error: 'Order payment is not in verified deliverable status.' });
        return;
      }

      const masterFileKey = String(entitlement.masterFileKey || '');
      const safeTitle =
        String(entitlement.productTitle || 'kulzbeat-master')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'kulzbeat-master';

      // Sample / demo master fallback mapped cleanly inside PUBLIC_SAMPLES_DIR
      if (masterFileKey.startsWith('sample:')) {
        const sampleFile = masterFileKey.slice('sample:'.length);
        if (!SAFE_FILENAME_REGEX.test(sampleFile)) {
          res.status(400).json({ error: 'Invalid sample deliverable key.' });
          return;
        }
        const samplePath = path.resolve(PUBLIC_SAMPLES_DIR, sampleFile);
        if (!isSafePathInside(PUBLIC_SAMPLES_DIR, samplePath) || !fs.existsSync(samplePath)) {
          res.status(404).json({ error: 'Master deliverable file missing.' });
          return;
        }
        const ext = path.extname(sampleFile) || '.mp3';
        res.setHeader('Content-Type', getMimeType(sampleFile));
        res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}-master${ext}"`);
        res.sendFile(samplePath);
        return;
      }

      const parts = masterFileKey.split('/');
      if (
        parts.length !== 2 ||
        !SAFE_ID_REGEX.test(parts[0]) ||
        !SAFE_FILENAME_REGEX.test(parts[1])
      ) {
        res.status(400).json({ error: 'Invalid master deliverable reference.' });
        return;
      }

      const privatePath = path.resolve(STORAGE_PRIVATE_DIR, parts[0], parts[1]);
      if (!isSafePathInside(STORAGE_PRIVATE_DIR, privatePath) || !fs.existsSync(privatePath)) {
        res.status(404).json({ error: 'Master file not found on server.' });
        return;
      }

      const ext = path.extname(parts[1]) || '.wav';
      res.setHeader('Content-Type', getMimeType(parts[1]));
      res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}-master${ext}"`);
      res.sendFile(privatePath);
    } catch (error) {
      console.error('Download stream error:', error);
      res.status(500).json({ error: 'Failed to deliver master file.' });
    }
  });

  app.get(
    '/api/marketplace/licence-certificate/:orderId/:itemId',
    async (req: Request, res: Response) => {
      try {
        const caller = await verifyCaller(req);
        if (!caller) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }

        const orderId = String(req.params.orderId || '');
        const itemId = String(req.params.itemId || '');
        if (!SAFE_ID_REGEX.test(orderId) || !SAFE_ID_REGEX.test(itemId)) {
          res.status(400).json({ error: 'Invalid certificate parameters.' });
          return;
        }

        const orderItem = await fetchFirestoreDoc('orderItems', itemId, caller.token);
        if (!orderItem || orderItem.orderId !== orderId) {
          res.status(404).json({ error: 'Licence order item not found.' });
          return;
        }

        const isAdmin = await isCallerAdmin(caller.user, caller.token);
        const uid = caller.user.uid;
        if (orderItem.buyerUid !== uid && orderItem.producerUid !== uid && !isAdmin) {
          res.status(403).json({ error: 'Unauthorized certificate access.' });
          return;
        }

        const orderNumber = escapeHtml(String(orderItem.orderNumber || orderId));
        const productTitle = escapeHtml(String(orderItem.productTitle || 'Beat'));
        const producerName = escapeHtml(String(orderItem.producerName || 'Producer'));
        const buyerName = escapeHtml(String(orderItem.buyerDisplayName || 'Artist'));
        const licenceName = escapeHtml(String(orderItem.licenceName || 'Standard Lease'));
        const usageTerms = escapeHtml(
          String(orderItem.usageTerms || 'Kulzbeat Marketplace Standard Usage Terms.'),
        );
        const signature = escapeHtml(String(orderItem.entitlementSignature || ''));
        const issuedAt = escapeHtml(String(orderItem.createdAt || new Date().toISOString()));
        const formattedPrice = `${escapeHtml(String(orderItem.currency || 'USD'))} ${(Number(orderItem.priceCents || 0) / 100).toFixed(2)}`;

        const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Kulzbeat Licence Certificate — ${orderNumber}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #101010; color: #f5f5f2; margin: 0; padding: 32px; }
    .sheet { max-width: 760px; margin: 0 auto; background: #181818; border: 1px solid #333; border-radius: 12px; padding: 36px; }
    .eyebrow { color: #facc15; font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
    h1 { margin: 8px 0 4px; font-size: 26px; }
    .sub { color: #a1a1aa; font-size: 14px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; border-top: 1px solid #2b2b2b; border-bottom: 1px solid #2b2b2b; padding: 20px 0; margin-bottom: 24px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #a1a1aa; }
    .val { font-size: 15px; font-weight: 600; margin-top: 4px; }
    .terms { background: #121212; border: 1px solid #2b2b2b; border-radius: 8px; padding: 16px; font-size: 14px; line-height: 1.6; white-space: pre-wrap; }
    .sig { margin-top: 24px; font-family: monospace; font-size: 11px; color: #a1a1aa; word-break: break-all; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="eyebrow">KULZBEAT ENTERTAINMENT HUB · TRACK MARKET LICENCE</div>
    <h1>Official Beat Licensing Agreement</h1>
    <div class="sub">Order Reference: ${orderNumber} · Issued: ${issuedAt}</div>
    <div class="grid">
      <div><div class="label">Composition / Beat</div><div class="val">${productTitle}</div></div>
      <div><div class="label">Producer / Licensor</div><div class="val">${producerName}</div></div>
      <div><div class="label">Licensee / Artist</div><div class="val">${buyerName}</div></div>
      <div><div class="label">Licence Category</div><div class="val">${licenceName}${orderItem.isExclusive ? ' (EXCLUSIVE)' : ''}</div></div>
      <div><div class="label">Total Paid</div><div class="val">${formattedPrice}</div></div>
      <div><div class="label">Status</div><div class="val">${escapeHtml(String(orderItem.status || 'completed')).toUpperCase()}</div></div>
    </div>
    <div class="label" style="margin-bottom:8px;">Granted Rights & Usage Conditions</div>
    <div class="terms">${usageTerms}</div>
    <div class="sig">Verification Signature: ${signature}</div>
  </div>
</body>
</html>`;

        res.json({
          orderNumber: String(orderItem.orderNumber || orderId),
          html,
        });
      } catch (error) {
        console.error('Licence certificate error:', error);
        res.status(500).json({ error: 'Unable to generate licence certificate.' });
      }
    },
  );

  // --- KULZBEAT COMMUNITY ENDPOINTS ---
  app.post(
    '/api/community/upload',
    upload.single('file'),
    async (req: Request, res: Response) => {
      try {
        const caller = await verifyCaller(req);
        if (!caller) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }
        const memberState = await isCallerActiveCommunityMember(caller.user, caller.token);
        if (!memberState.active) {
          res.status(403).json({ error: memberState.reason || 'Community access restricted.' });
          return;
        }

        const kind = String(req.body?.kind || 'image');
        if (!['image', 'audio', 'avatar'].includes(kind)) {
          res.status(400).json({ error: 'Invalid upload kind.' });
          return;
        }
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'No file attached.' });
          return;
        }

        const settingsDoc = await fetchFirestoreDoc(
          'siteContent',
          'communitySettings',
          caller.token,
        ).catch(() => null);
        const allowImages = settingsDoc?.allowImageUploads !== false;
        const allowAudio = settingsDoc?.allowAudioUploads !== false;
        const maxImageMb = Number(settingsDoc?.maxImageSizeMb) || 5;
        const maxAudioMb = Number(settingsDoc?.maxAudioSizeMb) || 15;

        if (kind !== 'avatar' && settingsDoc?.postingRestrictedToApproved === true) {
          const isApprovedOrMod =
            (await isCallerApprovedProducerOrAdmin(caller.user, caller.token)) ||
            (await isCallerModeratorOrAdmin(caller.user, caller.token));
          if (!isApprovedOrMod) {
            res.status(403).json({
              error: 'Community uploads are currently restricted to approved creators.',
            });
            return;
          }
        }

        const fileSizeMb = Number((file.size / (1024 * 1024)).toFixed(2));
        const ext = path.extname(file.originalname).toLowerCase();

        if (kind === 'image' || kind === 'avatar') {
          if (kind === 'image' && !allowImages) {
            res.status(403).json({ error: 'Image uploads are currently disabled by community moderation.' });
            return;
          }
          if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            res.status(400).json({ error: 'Images must be JPG, PNG, or WEBP.' });
            return;
          }
          if (fileSizeMb > maxImageMb) {
            res.status(400).json({ error: `Image exceeds ${maxImageMb} MB limit.` });
            return;
          }
        } else {
          if (!allowAudio) {
            res.status(403).json({ error: 'Audio uploads are currently disabled by community moderation.' });
            return;
          }
          if (!['.mp3', '.wav'].includes(ext)) {
            res.status(400).json({ error: 'Audio previews must be MP3 or WAV.' });
            return;
          }
          if (fileSizeMb > maxAudioMb) {
            res.status(400).json({ error: `Audio preview exceeds ${maxAudioMb} MB limit.` });
            return;
          }
        }

        const uid = caller.user.uid;
        if (!SAFE_ID_REGEX.test(uid)) {
          res.status(400).json({ error: 'Invalid user identifier.' });
          return;
        }

        const uniqueFilename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${sanitizeFilename(file.originalname)}`;
        const userCommDir = path.resolve(STORAGE_PUBLIC_DIR, `comm_${uid}`);
        fs.mkdirSync(userCommDir, { recursive: true });
        const destPath = path.resolve(userCommDir, uniqueFilename);
        if (!isSafePathInside(STORAGE_PUBLIC_DIR, destPath)) {
          res.status(400).json({ error: 'Invalid storage path.' });
          return;
        }
        fs.writeFileSync(destPath, file.buffer);
        res.json({
          url: `/api/community/media/${encodeURIComponent(uid)}/${encodeURIComponent(uniqueFilename)}`,
          sizeMb: fileSizeMb,
        });
      } catch (error) {
        console.error('Community upload error:', error);
        res.status(500).json({ error: 'Community upload failed.' });
      }
    },
  );

  app.get('/api/community/media/:uid/:filename', (req: Request, res: Response) => {
    const uid = String(req.params.uid || '');
    const filename = String(req.params.filename || '');
    if (!SAFE_ID_REGEX.test(uid) || !SAFE_FILENAME_REGEX.test(filename)) {
      res.status(400).json({ error: 'Invalid media parameters.' });
      return;
    }
    const targetPath = path.resolve(STORAGE_PUBLIC_DIR, `comm_${uid}`, filename);
    if (!isSafePathInside(STORAGE_PUBLIC_DIR, targetPath) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Community media not found.' });
      return;
    }
    res.setHeader('Content-Type', getMimeType(filename));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  app.post('/api/community/validate-post', async (req: Request, res: Response) => {
    try {
      const caller = await verifyCaller(req);
      if (!caller) {
        res.status(401).json({ error: 'Please sign in to publish a discussion.' });
        return;
      }
      const memberState = await isCallerActiveCommunityMember(caller.user, caller.token);
      if (!memberState.active) {
        res.status(403).json({ error: memberState.reason || 'Posting is disabled for this account.' });
        return;
      }

      const [settingsDoc, isModOrAdmin, isApprovedProdOrAdmin] = await Promise.all([
        fetchFirestoreDoc('siteContent', 'communitySettings', caller.token).catch(() => null),
        isCallerModeratorOrAdmin(caller.user, caller.token),
        isCallerApprovedProducerOrAdmin(caller.user, caller.token),
      ]);

      if (settingsDoc?.postingRestrictedToApproved === true && !isApprovedProdOrAdmin && !isModOrAdmin) {
        res.status(403).json({
          error: 'New discussions are currently limited to approved creators.',
        });
        return;
      }

      const linkedProductId = String(req.body?.linkedProductId || '').trim();
      const cooldownSeconds = Number(settingsDoc?.postCooldownSeconds ?? 30);
      const maxPostsPerDay = Number(settingsDoc?.maxPostsPerDay ?? 15);
      const maxPromoPostsPerDay = Number(settingsDoc?.maxPromoPostsPerDay ?? 2);

      if (!isModOrAdmin) {
        const userPosts = await queryUserCommunityPosts(caller.user.uid, caller.token);
        const nowMs = Date.now();
        const oneDayAgoMs = nowMs - 24 * 60 * 60 * 1000;

        let latestCreatedMs = 0;
        let postsToday = 0;
        let promoToday = 0;

        for (const p of userPosts) {
          const ms = p.createdAt ? Date.parse(String(p.createdAt)) : 0;
          if (Number.isFinite(ms) && ms > 0) {
            if (ms > latestCreatedMs) latestCreatedMs = ms;
            if (ms >= oneDayAgoMs) {
              postsToday += 1;
              if (typeof p.linkedProductId === 'string' && p.linkedProductId.trim().length > 0) {
                promoToday += 1;
              }
            }
          }
        }

        if (cooldownSeconds > 0 && latestCreatedMs > 0) {
          const elapsedSec = Math.floor((nowMs - latestCreatedMs) / 1000);
          if (elapsedSec < cooldownSeconds) {
            const waitSec = cooldownSeconds - elapsedSec;
            res.status(429).json({
              error: `Please wait ${waitSec}s before starting another discussion.`,
            });
            return;
          }
        }

        if (postsToday >= maxPostsPerDay) {
          res.status(429).json({
            error: `Daily discussion limit (${maxPostsPerDay} posts per 24h) reached.`,
          });
          return;
        }

        if (linkedProductId && promoToday >= maxPromoPostsPerDay) {
          res.status(429).json({
            error: `Daily beat promotion limit (${maxPromoPostsPerDay} promo posts per 24h) reached.`,
          });
          return;
        }
      }

      if (linkedProductId) {
        if (!SAFE_ID_REGEX.test(linkedProductId)) {
          res.status(400).json({ error: 'Invalid Track Market beat identifier.' });
          return;
        }
        if (!isApprovedProdOrAdmin && !isModOrAdmin) {
          res.status(403).json({
            error: 'Only approved Track Market producers may embed marketplace beats in community posts.',
          });
          return;
        }
        const product = await fetchFirestoreDoc('marketplaceProducts', linkedProductId, caller.token);
        if (!product || product.status !== 'approved' || product.isPublished !== true) {
          res.status(400).json({
            error: 'Embedded beat must be an approved, published Track Market listing.',
          });
          return;
        }
        if (product.producerUid !== caller.user.uid && !isModOrAdmin) {
          res.status(403).json({
            error: 'You can only embed beats from your own approved Producer storefront.',
          });
          return;
        }

        const currency = String(product.currency || 'USD');
        const sym = currency === 'NGN' ? '₦' : currency === 'GBP' ? '£' : currency === 'EUR' ? '€' : '$';
        const priceLabel = `${sym}${(Number(product.basePriceCents || 2900) / 100).toFixed(2)}`;
        res.json({
          ok: true,
          linkedProduct: {
            id: linkedProductId,
            title: String(product.title || 'Beat Listing'),
            producerSlug: String(product.producerSlug || ''),
            priceLabel,
          },
        });
        return;
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('Community post validation error:', error);
      res.status(500).json({ error: 'Unable to validate discussion post.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Kulzbeat Hub & Track Market server listening on http://0.0.0.0:${port}`);
  });
}

void bootstrapServer();
