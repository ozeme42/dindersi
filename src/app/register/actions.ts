'use server';

import { getAdminDb } from '@/lib/firebase-admin';
import { getProfileFormOptionsAction, clearProfileFormOptionsCache } from '@/app/student/profile/actions';
import type { School, SchoolClass } from '@/lib/types';

export async function getRegisterFormOptionsAction(): Promise<{ classes: SchoolClass[]; schools: School[] }> {
  const options = await getProfileFormOptionsAction();
  return options;
}

export async function checkUsernameAvailableAction(username: string): Promise<{ available: boolean }> {
  const value = (username || '').trim();
  if (!value) return { available: false };
  try {
    const adminDb = getAdminDb();
    const snap = await adminDb.collection('users').where('username', '==', value).select('username').limit(1).get();
    return { available: snap.empty };
  } catch {
    return { available: false };
  }
}

export async function ensureSchoolAction(name: string): Promise<{ success: boolean }> {
  const schoolName = (name || '').trim();
  if (!schoolName) return { success: false };
  try {
    const adminDb = getAdminDb();
    const existing = await adminDb.collection('schools').where('name', '==', schoolName).select('name').limit(1).get();
    if (existing.empty) {
      await adminDb.collection('schools').add({ name: schoolName });
      await clearProfileFormOptionsCache();
    }
    return { success: true };
  } catch {
    return { success: false };
  }
}
