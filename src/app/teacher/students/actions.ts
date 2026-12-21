'use server';

import crypto from 'crypto';
import type { UserProfile, SchoolClass, School } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { saveLocalGuestStudent } from "@/app/teacher/smartboard/sync-actions";
import { normalizeNameToEmailLocalPart, normalizeUsernameInput } from "@/lib/utils";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { commitBatchInChunks, requireTeacher, serializeFirestoreData, type VerifiedServerUser } from "@/lib/server-auth";

const USERNAME_REGEX = /^[a-z0-9_.-]{3,30}$/;
const DEFAULT_STUDENT_PASSWORD = '123456';

function normalizeTrText(val?: string | null): string {
    return (val || '').trim().toLocaleLowerCase('tr');
}

function assertSchoolAccess(caller: VerifiedServerUser, targetData?: Record<string, any> | null) {
    if (caller.role === 'superadmin') return;
    if (!targetData) return;
    const callerSchool = normalizeTrText(caller.schoolName);
    const targetSchool = normalizeTrText(targetData.schoolName);
    if (callerSchool && targetSchool && callerSchool === targetSchool) return;
    if (targetData.teacherId && targetData.teacherId === caller.uid) return;
    throw new Error('Bu öğrenci üzerinde işlem yapma yetkiniz yok.');
}

async function ensureUniqueUsername(
    db: FirebaseFirestore.Firestore,
    seed: string,
    excludeUid?: string,
    takenSet?: Set<string>
): Promise<string> {
    let base = normalizeUsernameInput(normalizeNameToEmailLocalPart(seed) || seed).replace(/[^a-z0-9_.-]/g, '');
    if (base.length < 3) {
        base = (base + 'ogr').slice(0, Math.max(3, base.length + 3));
    }
    base = base.slice(0, 26);

    let candidate = base;
    let suffix = 1;
    while (true) {
        const inSet = takenSet?.has(candidate);
        let inDb = false;
        if (!inSet) {
            const snap = await db.collection('users').where('username', '==', candidate).get();
            inDb = snap.docs.some(d => d.id !== excludeUid);
        }
        if (!inSet && !inDb) {
            takenSet?.add(candidate);
            return candidate;
        }
        suffix += 1;
        candidate = `${base.slice(0, 26)}${suffix}`;
    }
}

// --- YARDIMCI FONKSİYON: RECURSIVE (DERİNLEMESİNE) SERIALIZER ---
const deepSerialize = (data: any): any => {
    if (data === null || data === undefined) {
        return data;
    }

    if (typeof data === 'object' && 'toDate' in data && typeof data.toDate === 'function') {
        return data.toDate().toISOString();
    }
    
    if (data instanceof Date) {
        return data.toISOString();
    }

    if (Array.isArray(data)) {
        return data.map(item => deepSerialize(item));
    }

    if (typeof data === 'object') {
        const newData: any = {};
        for (const key of Object.keys(data)) {
            newData[key] = deepSerialize(data[key]);
        }
        return newData;
    }

    return data;
};

// --- VERİ ÇEKME İŞLEMLERİ ---

export async function getStudentData(_teacher?: UserProfile): Promise<{ students: UserProfile[], classes: SchoolClass[], schools: School[] }> {
  noStore();
  const db = getAdminDb();

  try {
    const caller = await requireTeacher();
    const isSuperadmin = caller.role === 'superadmin';
    const callerSchool = caller.schoolName?.trim() || '';

    let usersQuery: FirebaseFirestore.Query = db.collection('users');
    if (!isSuperadmin) {
      if (callerSchool) {
        usersQuery = usersQuery.where('schoolName', '==', callerSchool);
      } else {
        usersQuery = usersQuery.where('teacherId', '==', caller.uid);
      }
    }

    const [classesSnap, schoolsSnap, allUsersSnap] = await Promise.all([
      db.collection('classes').orderBy('name', 'asc').get(),
      db.collection('schools').orderBy('name', 'asc').get(),
      usersQuery.get()
    ]);

    const allowedRoles = isSuperadmin
      ? ['student', 'guest', 'pending', 'teacher', 'superadmin']
      : ['student', 'guest', 'pending'];

    const allUsers = allUsersSnap.docs
      .map(doc => ({
        uid: doc.id,
        ...serializeFirestoreData(doc.data()),
      } as UserProfile))
      .filter(user => allowedRoles.includes(user.role));

    const classes = classesSnap.docs.map(doc => ({
      id: doc.id,
      ...serializeFirestoreData(doc.data()),
    } as SchoolClass));

    const schoolSet = new Map<string, School>();
    schoolsSnap.docs.forEach(doc => {
      const schoolData = doc.data() as { name: string };
      if (schoolData.name && !schoolSet.has(schoolData.name.toLowerCase())) {
        schoolSet.set(schoolData.name.toLowerCase(), { id: doc.id, name: schoolData.name });
      }
    });

    allUsersSnap.docs.forEach(userDoc => {
      const student = userDoc.data() as any;
      if (student.schoolName && !schoolSet.has(student.schoolName.toLowerCase())) {
        const pseudoId = student.schoolName.toLowerCase().replace(/\s+/g, '-');
        schoolSet.set(student.schoolName.toLowerCase(), { id: pseudoId, name: student.schoolName });
      }
    });

    const combinedSchools = Array.from(schoolSet.values()).sort((a, b) => a.name.localeCompare(b.name, 'tr'));

    return {
      students: allUsers,
      classes,
      schools: combinedSchools,
    };
  } catch (error) {
    console.error('Error fetching student data:', error);
    return { students: [], classes: [], schools: [] };
  }
}

// --- YAZMA İŞLEMLERİ ---

type SaveUserData = {
    uid?: string;
    displayName: string;
    username?: string;
    email?: string;
    role: 'student' | 'teacher' | 'superadmin' | 'guest' | 'pending';
    class?: string;
    schoolName?: string;
    password?: string;
    score?: number;
};

export async function saveUser(data: SaveUserData): Promise<{ success: boolean; error?: string }> {
    const { uid, displayName, username, email, role, class: className, schoolName, password, score } = data;
    
    try {
        const caller = await requireTeacher();
        const isSuperadmin = caller.role === 'superadmin';
        if (!isSuperadmin && (role === 'teacher' || role === 'superadmin')) {
            return { success: false, error: 'Öğretmen veya süper yönetici rolü atama yetkiniz yok.' };
        }

        const effectiveSchoolName = isSuperadmin
            ? (schoolName || '')
            : (caller.schoolName || schoolName || '');

        const auth = getAdminAuth();
        const db = getAdminDb();

        if (effectiveSchoolName) {
            const schoolsRef = db.collection('schools');
            const schoolQuery = await schoolsRef.where('name', '==', effectiveSchoolName).limit(1).get();
            if (schoolQuery.empty) {
                await schoolsRef.add({ name: effectiveSchoolName });
            }
        }

        const cleanedUsername = username ? normalizeUsernameInput(username) : '';
        if (cleanedUsername && !USERNAME_REGEX.test(cleanedUsername)) {
            return { success: false, error: 'Kullanıcı adı 3-30 karakter olmalı; sadece harf, rakam, nokta, tire ve alt çizgi içerebilir.' };
        }
        if (cleanedUsername) {
            const duplicateSnap = await db.collection('users').where('username', '==', cleanedUsername).get();
            const hasConflict = duplicateSnap.docs.some(d => d.id !== uid);
            if (hasConflict) {
                return { success: false, error: `"${cleanedUsername}" kullanıcı adı başka bir kullanıcı tarafından kullanılıyor.` };
            }
        }

        if (uid) { // Güncelleme
            const userDocRef = db.collection('users').doc(uid);
            const existingSnap = await userDocRef.get();
            if (!existingSnap.exists) {
                return { success: false, error: 'Kullanıcı bulunamadı.' };
            }
            assertSchoolAccess(caller, existingSnap.data());

            const updatePayload: any = { displayName };
            if (password) {
                updatePayload.password = password;
            }
            
            if (Object.keys(updatePayload).length > 0) {
              try {
                  await auth.updateUser(uid, updatePayload);
              } catch (authErr: any) {
                  if (existingSnap.data()?.role !== 'guest') throw authErr;
              }
            }
            
            const firestoreUpdate: Record<string, any> = {
                displayName,
                role,
                class: className || '',
                schoolName: effectiveSchoolName,
                score: score || 0,
            };
            if (cleanedUsername) {
                firestoreUpdate.username = cleanedUsername;
            }
            await userDocRef.update(firestoreUpdate);

        } else { // Yeni Kayıt
            const finalPassword = password || (role === 'student' ? DEFAULT_STUDENT_PASSWORD : '');
            if (!finalPassword) {
                return { success: false, error: 'Yeni kullanıcı için şifre zorunludur.' };
            }
            
            const finalUsername = cleanedUsername || await ensureUniqueUsername(db, displayName);
            const finalEmail = email || `${finalUsername}@degerleroyunu.com`;
            
            const newUserRecord = await auth.createUser({
                email: finalEmail,
                password: finalPassword,
                displayName,
            });

            const userProfile: Omit<UserProfile, 'uid'> = {
                displayName,
                username: finalUsername,
                email: finalEmail,
                role,
                class: className || '',
                schoolName: effectiveSchoolName,
                score: 0,
                createdAt: FieldValue.serverTimestamp() as any, 
                ownedItems: [],
                teacherId: caller.uid,
            };
            
            await db.collection('users').doc(newUserRecord.uid).set(userProfile);
        }
        return { success: true };
    } catch (error: any) {
        console.error("Error saving user: ", error);
        return { success: false, error: error.message };
    }
}

export async function bulkAddStudents(
    names: string[],
    className: string,
    schoolName: string,
    teacherId?: string | null
): Promise<{
    success: boolean;
    error?: string;
    successCount?: number;
    createdAccounts?: Array<{ displayName: string; username: string; email: string; tempPassword: string }>;
}> {
    if (!names || names.length === 0) {
        return { success: false, error: "Eklenecek öğrenci adı bulunamadı." };
    }

    try {
        const caller = await requireTeacher();
        const effectiveSchoolName = caller.role === 'superadmin'
            ? schoolName
            : (caller.schoolName || schoolName);
        const effectiveTeacherId = caller.role === 'superadmin'
            ? (teacherId || caller.uid)
            : caller.uid;

        const auth = getAdminAuth();
        const db = getAdminDb();

        if (effectiveSchoolName) {
            const schoolsRef = db.collection('schools');
            const schoolQuery = await schoolsRef.where('name', '==', effectiveSchoolName).limit(1).get();
            if (schoolQuery.empty) {
                await schoolsRef.add({ name: effectiveSchoolName });
            }
        }

        const existingUsernameSnap = await db.collection('users').select('username').get();
        const takenUsernames = new Set<string>(
            existingUsernameSnap.docs
                .map(d => normalizeUsernameInput((d.data() as any).username || ''))
                .filter(Boolean)
        );

        const successfulCreations: Array<{
            uid: string;
            profile: Omit<UserProfile, 'uid'>;
            credentials: { displayName: string; username: string; email: string; tempPassword: string };
        }> = [];
        const failedCreations: Array<{ name: string; reason: string }> = [];

        for (const name of names) {
            const finalDisplayName = name.trim();
            if (!finalDisplayName) continue;

            const generatedUsername = await ensureUniqueUsername(db, finalDisplayName, undefined, takenUsernames);
            const email = `${generatedUsername}@degerleroyunu.com`;
            const password = DEFAULT_STUDENT_PASSWORD;

            try {
                let userRecord;
                let finalEmail = email;
                try {
                    userRecord = await auth.createUser({
                        email: finalEmail,
                        password,
                        displayName: finalDisplayName,
                    });
                } catch (authErr: any) {
                    if (authErr.code === 'auth/email-already-exists') {
                        finalEmail = `${generatedUsername}.${crypto.randomBytes(2).toString('hex')}@degerleroyunu.com`;
                        userRecord = await auth.createUser({
                            email: finalEmail,
                            password,
                            displayName: finalDisplayName,
                        });
                    } else {
                        throw authErr;
                    }
                }

                const userProfile: Omit<UserProfile, 'uid'> = {
                    displayName: finalDisplayName,
                    username: generatedUsername,
                    email: finalEmail,
                    role: 'student',
                    class: className,
                    schoolName: effectiveSchoolName,
                    score: 0,
                    createdAt: FieldValue.serverTimestamp() as any,
                    ownedItems: [],
                    teacherId: effectiveTeacherId,
                };

                successfulCreations.push({
                    uid: userRecord.uid,
                    profile: userProfile,
                    credentials: {
                        displayName: finalDisplayName,
                        username: generatedUsername,
                        email: finalEmail,
                        tempPassword: password,
                    },
                });
            } catch (error: any) {
                failedCreations.push({ name: finalDisplayName, reason: error.message });
            }
        }

        if (successfulCreations.length > 0) {
            await commitBatchInChunks(db, successfulCreations, (batch, item) => {
                batch.set(db.collection('users').doc(item.uid), item.profile);
            });
        }

        const createdAccounts = successfulCreations.map(item => item.credentials);

        if (failedCreations.length > 0) {
            console.error("Bulk add failures:", failedCreations);
            return {
                success: false,
                error: `${failedCreations.length} öğrenci oluşturulamadı. Lütfen isimleri kontrol edin.`,
                successCount: successfulCreations.length,
                createdAccounts,
            };
        }

        return { success: true, successCount: successfulCreations.length, createdAccounts };
    } catch (error: any) {
        console.error("Error in bulkAddStudents:", error);
        return { success: false, error: error.message || "Toplu ekleme sırasında hata oluştu." };
    }
}

export async function addStudentToClass(displayName: string, className: string, teacherId: string | null = null): Promise<{ success: boolean; error?: string; newUser?: UserProfile }> {
    const finalDisplayName = displayName.trim();
    if (!finalDisplayName) {
        return { success: false, error: "Öğrenci adı boş olamaz." };
    }
    
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const docRef = db.collection("users").doc();
        
        const newUserProfile: Omit<UserProfile, 'uid'> = {
            displayName: finalDisplayName,
            email: `${docRef.id}@guest.degerleroyunu.app`,
            role: 'guest',
            class: className,
            schoolName: caller.schoolName || '',
            score: 0,
            createdAt: FieldValue.serverTimestamp() as any,
            teacherId: caller.role === 'superadmin' ? (teacherId || caller.uid) : caller.uid,
            ownedItems: [],
        };

        await docRef.set(newUserProfile);
        
        const serializableNewUser: UserProfile = {
            ...newUserProfile,
            uid: docRef.id,
            createdAt: new Date().toISOString(),
        };
        
        await saveLocalGuestStudent(serializableNewUser).catch(err => console.warn("Failed saving to local guest students file:", err));
        
        return { success: true, newUser: serializableNewUser };

    } catch (error: any) {
        console.error("Error creating new guest student:", error);
        return { success: false, error: `Sanal öğrenci oluşturulurken hata: ${error.message}` };
    }
}

export async function approveStudent(uid: string): Promise<{ success: boolean; error?: string }> {
    if (!uid) {
        return { success: false, error: 'Kullanıcı ID\'si eksik.' };
    }
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const userDocRef = db.collection('users').doc(uid);
        const userSnap = await userDocRef.get();
        if (!userSnap.exists) {
            return { success: false, error: 'Öğrenci bulunamadı.' };
        }
        assertSchoolAccess(caller, userSnap.data());
        await userDocRef.update({ role: 'student' });
        return { success: true };
    } catch (error: any) {
        console.error("Error approving student:", error);
        return { success: false, error: error?.message || 'Öğrenci onaylanırken bir hata oluştu.' };
    }
}

export async function approveBulkStudents(uids: string[]): Promise<{ success: boolean; count?: number; error?: string }> {
    if (!uids || uids.length === 0) {
        return { success: false, error: 'Onaylanacak öğrenci seçilmedi.' };
    }
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const refs = uids.map(id => db.collection('users').doc(id));
        const snaps = await db.getAll(...refs);
        const validIds: string[] = [];
        for (const snap of snaps) {
            if (!snap.exists) continue;
            assertSchoolAccess(caller, snap.data());
            if (snap.data()?.role === 'pending') {
                validIds.push(snap.id);
            }
        }
        if (validIds.length === 0) {
            return { success: false, error: 'Onay bekleyen uygun öğrenci bulunamadı.' };
        }
        await commitBatchInChunks(db, validIds, (batch, id) => {
            batch.update(db.collection('users').doc(id), { role: 'student' });
        });
        return { success: true, count: validIds.length };
    } catch (error: any) {
        console.error("Error approving bulk students:", error);
        return { success: false, error: error?.message || 'Toplu onay sırasında hata oluştu.' };
    }
}

export async function updateStudentClass(studentId: string, newClassName: string) {
    try {
      const caller = await requireTeacher();
      const db = getAdminDb();
      const userRef = db.collection('users').doc(studentId);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        return { success: false, error: 'Öğrenci bulunamadı.' };
      }
      assertSchoolAccess(caller, userSnap.data());
      await userRef.update({
        class: newClassName
      });
      return { success: true };
    } catch (error: any) {
      console.error("Error updating student class:", error);
      return { success: false, error: error?.message || "Sınıf güncellenirken bir hata oluştu." };
    }
}

// --- DÜZELTİLMİŞ PUAN EKLEME FONKSİYONU (KORUNDU) ---
export async function addStudentScore(uid: string, scoreToAdd: number, reason: string): Promise<{ success: boolean; error?: string }> {
    if (!uid) {
        return { success: false, error: "Öğrenci ID'si bulunamadı." };
    }

    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const userRef = db.collection('users').doc(uid);
        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            return { success: false, error: 'Öğrenci bulunamadı.' };
        }
        assertSchoolAccess(caller, userSnap.data());
        
        const batch = db.batch();

        // 1. Kullanıcının puanını güncelle
        batch.update(userRef, {
            score: FieldValue.increment(scoreToAdd)
        });

        // 2. Global 'scoreEvents' tablosuna yaz
        const globalEventRef = db.collection('scoreEvents').doc();
        
        batch.set(globalEventRef, {
            userId: uid,
            points: scoreToAdd,
            gameType: scoreToAdd >= 0 ? 'manual_reward' : 'manual_penalty', 
            context: reason, 
            completed: true, 
            timestamp: FieldValue.serverTimestamp(),
            createdAt: FieldValue.serverTimestamp(),
            awardedBy: caller.uid,
        });

        await batch.commit();

        return { success: true };
    } catch (error: any) {
        console.error("Error adding score:", error);
        return { success: false, error: error?.message || "Puan eklenirken bir hata oluştu." };
    }
}

export async function addBulkStudentScore(uids: string[], scoreToAdd: number, reason: string): Promise<{ success: boolean; count?: number; error?: string }> {
    if (!uids || uids.length === 0) {
        return { success: false, error: 'Puan eklenecek öğrenci seçilmedi.' };
    }
    if (!scoreToAdd || !Number.isFinite(scoreToAdd)) {
        return { success: false, error: 'Geçerli bir puan miktarı girin.' };
    }

    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const refs = uids.map(id => db.collection('users').doc(id));
        const snaps = await db.getAll(...refs);
        const validIds: string[] = [];
        for (const snap of snaps) {
            if (!snap.exists) continue;
            assertSchoolAccess(caller, snap.data());
            validIds.push(snap.id);
        }
        if (validIds.length === 0) {
            return { success: false, error: 'Yetkili öğrenci bulunamadı.' };
        }

        // 2 writes per student => 200 students per batch keeps safely < 500
        await commitBatchInChunks(db, validIds, (batch, studentId) => {
            const userRef = db.collection('users').doc(studentId);
            batch.update(userRef, { score: FieldValue.increment(scoreToAdd) });
            const eventRef = db.collection('scoreEvents').doc();
            batch.set(eventRef, {
                userId: studentId,
                points: scoreToAdd,
                gameType: scoreToAdd >= 0 ? 'manual_reward' : 'manual_penalty',
                context: reason || 'Toplu öğretmen puanı',
                completed: true,
                timestamp: FieldValue.serverTimestamp(),
                createdAt: FieldValue.serverTimestamp(),
                awardedBy: caller.uid,
            });
        }, 200);

        return { success: true, count: validIds.length };
    } catch (error: any) {
        console.error("Error adding bulk score:", error);
        return { success: false, error: error?.message || 'Toplu puan eklenirken bir hata oluştu.' };
    }
}

export async function deleteStudentUser(userId: string): Promise<{ success: boolean; error?: string }> {
    if (!userId) return { success: false, error: 'Kullanıcı ID eksik.' };
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const auth = getAdminAuth();
        const userRef = db.collection('users').doc(userId);
        const snap = await userRef.get();
        if (!snap.exists) return { success: false, error: 'Kullanıcı bulunamadı.' };
        const data = snap.data();
        assertSchoolAccess(caller, data);
        if (caller.role !== 'superadmin' && (data?.role === 'teacher' || data?.role === 'superadmin')) {
            return { success: false, error: 'Bu hesabı silme yetkiniz yok.' };
        }
        await userRef.delete();
        try { await auth.deleteUser(userId); } catch {}
        return { success: true };
    } catch (error: any) {
        console.error("Error deleting student user:", error);
        return { success: false, error: error?.message || 'Öğrenci silinirken bir hata oluştu.' };
    }
}

export async function deleteBulkStudentUsers(userIds: string[]): Promise<{ success: boolean; count?: number; error?: string }> {
    if (!userIds?.length) return { success: false, error: 'Silinecek öğrenci seçilmedi.' };
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const auth = getAdminAuth();
        const snaps = await db.getAll(...userIds.map(id => db.collection('users').doc(id)));
        const allowedIds: string[] = [];
        for (const snap of snaps) {
            if (!snap.exists) continue;
            const data = snap.data();
            assertSchoolAccess(caller, data);
            if (caller.role !== 'superadmin' && (data?.role === 'teacher' || data?.role === 'superadmin')) continue;
            allowedIds.push(snap.id);
        }
        if (allowedIds.length === 0) return { success: false, error: 'Silme yetkiniz olan öğrenci bulunamadı.' };
        await commitBatchInChunks(db, allowedIds, (batch, uid) => {
            batch.delete(db.collection('users').doc(uid));
        });
        for (const uid of allowedIds) {
            try { await auth.deleteUser(uid); } catch {}
        }
        return { success: true, count: allowedIds.length };
    } catch (error: any) {
        console.error("Error bulk deleting student users:", error);
        return { success: false, error: error?.message || 'Toplu silme işlemi sırasında hata oluştu.' };
    }
}