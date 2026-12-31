'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { serializeFirestoreData } from '@/lib/server-auth';
import type { UserProfile } from '@/lib/types';

export type LoginCandidate = {
  uid?: string;
  email: string;
  profile?: UserProfile;
};

export type LoginLookupResult = {
  candidates: LoginCandidate[];
  sawPendingOnly: boolean;
};

/**
 * Kullanıcı adı / e-posta / ad soyad ile giriş adaylarını Admin SDK üzerinden
 * tek server action çağrısında çözer. İstemci Firestore okuması yapılmaz.
 */
export async function resolveLoginCandidatesAction(params: {
  loginInput: string;
  normalizedUsername: string;
}): Promise<LoginLookupResult> {
  const loginInput = (params.loginInput || '').trim();
  const normalizedUsername = (params.normalizedUsername || '').trim();
  const candidates: LoginCandidate[] = [];
  const seenEmails = new Set<string>();
  let sawPendingOnly = false;

  if (!loginInput) return { candidates, sawPendingOnly };

  const adminDb = getAdminDb();

  const addDocs = (docs: FirebaseFirestore.QueryDocumentSnapshot[]) => {
    for (const d of docs) {
      const data = serializeFirestoreData(d.data() as any) as UserProfile;
      const email = (data.email || '').trim();
      if (data.role === 'pending') {
        sawPendingOnly = true;
        continue;
      }
      if (!email) continue;
      const key = email.toLowerCase();
      if (seenEmails.has(key)) continue;
      seenEmails.add(key);
      candidates.push({ uid: d.id, email, profile: { ...data, uid: d.id } });
    }
  };

  const isEmailInput = loginInput.includes('@') && !loginInput.startsWith('@');

  // 1. E-posta
  if (isEmailInput) {
    const lowerEmail = loginInput.toLowerCase();
    const snap = await adminDb.collection('users').where('email', '==', lowerEmail).limit(5).get();
    if (!snap.empty) {
      addDocs(snap.docs);
    } else if (loginInput !== lowerEmail) {
      const rawSnap = await adminDb.collection('users').where('email', '==', loginInput).limit(5).get();
      if (!rawSnap.empty) addDocs(rawSnap.docs);
    }
  }

  // 2. Kullanıcı adı
  if (candidates.length === 0 && !isEmailInput && normalizedUsername) {
    const snap = await adminDb.collection('users').where('username', '==', normalizedUsername).limit(5).get();
    if (!snap.empty) {
      addDocs(snap.docs);
    } else if (loginInput !== normalizedUsername && !loginInput.startsWith('@')) {
      const rawSnap = await adminDb.collection('users').where('username', '==', loginInput).limit(5).get();
      if (!rawSnap.empty) addDocs(rawSnap.docs);
    }
  }

  // 3. Ad soyad
  if (candidates.length === 0 && !isEmailInput && !loginInput.startsWith('@')) {
    const exactSnap = await adminDb.collection('users').where('displayName', '==', loginInput).limit(5).get();
    if (!exactSnap.empty) addDocs(exactSnap.docs);

    if (candidates.length === 0) {
      const titleCased = loginInput
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1).toLocaleLowerCase('tr-TR'))
        .join(' ');
      if (titleCased && titleCased !== loginInput) {
        const titledSnap = await adminDb.collection('users').where('displayName', '==', titleCased).limit(5).get();
        if (!titledSnap.empty) addDocs(titledSnap.docs);
      }
    }

    if (candidates.length === 0) {
      const upperCased = loginInput.toLocaleUpperCase('tr-TR');
      if (upperCased && upperCased !== loginInput) {
        const upperSnap = await adminDb.collection('users').where('displayName', '==', upperCased).limit(5).get();
        if (!upperSnap.empty) addDocs(upperSnap.docs);
      }
    }
  }

  return JSON.parse(JSON.stringify({ candidates, sawPendingOnly }));
}

export async function getLoginProfileAction(uid: string): Promise<UserProfile | null> {
  if (!uid) return null;
  try {
    const adminDb = getAdminDb();
    const snap = await adminDb.collection('users').doc(uid).get();
    if (!snap.exists) return null;
    return JSON.parse(JSON.stringify({ ...(serializeFirestoreData(snap.data() as any) as any), uid }));
  } catch {
    return null;
  }
}
