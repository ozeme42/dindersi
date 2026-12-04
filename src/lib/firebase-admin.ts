import { initializeApp, getApps, getApp, cert, ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';

const DEFAULT_STORAGE_BUCKET = (
  process.env.FIREBASE_STORAGE_BUCKET ||
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  'tamuyum.firebasestorage.app'
).trim();

export function getAdminApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY;

  if (privateKeyRaw) {
    const privateKey = privateKeyRaw.replace(/\\n/g, '\n');
    const serviceAccount: ServiceAccount = {
      projectId,
      clientEmail,
      privateKey,
    };
    return initializeApp({
      credential: cert(serviceAccount),
      storageBucket: DEFAULT_STORAGE_BUCKET,
    });
  }

  // Fallback to Application Default Credentials (ADC) for production environments like Firebase App Hosting
  return initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || 'tamuyum',
    storageBucket: DEFAULT_STORAGE_BUCKET,
  });
}


export function getAdminDb() {
  return getFirestore(getAdminApp());
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}

export function getAdminStorageBucket(bucketName?: string) {
  return getStorage(getAdminApp()).bucket((bucketName || DEFAULT_STORAGE_BUCKET).trim());
}
