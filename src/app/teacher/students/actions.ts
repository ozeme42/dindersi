'use server';

import type { UserProfile, SchoolClass, School } from "@/lib/types";
import { unstable_noStore as noStore } from 'next/cache';
import { saveLocalGuestStudent } from "@/app/teacher/smartboard/sync-actions";
import { normalizeNameToEmailLocalPart, normalizeUsernameInput } from "@/lib/utils";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

const USERNAME_REGEX = /^[a-z0-9_.-]{3,30}$/;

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

export async function getStudentData(teacher?: UserProfile): Promise<{ students: UserProfile[], classes: SchoolClass[], schools: School[] }> {
  noStore();
  const db = getAdminDb();

  try {
    const [classesSnap, schoolsSnap, allUsersSnap] = await Promise.all([
      db.collection('classes').orderBy('name', 'asc').get(),
      db.collection('schools').orderBy('name', 'asc').get(),
      db.collection('users').get()
    ]);
    
    // 1. KULLANICI VERİLERİNİ GÜVENLİ HALE GETİRİYORUZ
    let allUsers = allUsersSnap.docs.map(doc => {
        const serializedData = deepSerialize(doc.data());
        return { 
            uid: doc.id, 
            ...serializedData, 
        } as UserProfile
    }).filter(user => ['student', 'guest', 'pending', 'teacher', 'superadmin'].includes(user.role));

    // Eğer istek yapan bir öğretmense (Süper Admin DEĞİLSE), sadece kendi okulunun ÖĞRENCİLERİNİ görsün.
    if (teacher && teacher.role === 'teacher') {
        if (teacher.schoolName) {
            const teacherSchool = teacher.schoolName.trim().toLocaleLowerCase('tr');
            allUsers = allUsers.filter(u => 
                u.schoolName && 
                u.schoolName.trim().toLocaleLowerCase('tr') === teacherSchool && 
                ['student', 'guest', 'pending'].includes(u.role)
            );
        } else {
            allUsers = [];
        }
    }
    
    // 2. SINIF VERİLERİNİ GÜVENLİ HALE GETİRİYORUZ
    const classes = classesSnap.docs.map(doc => {
        const serializedData = deepSerialize(doc.data());
        return { 
            id: doc.id, 
            ...serializedData 
        } as SchoolClass
    });
    
    // 3. OKUL VERİLERİNİ GÜVENLİ HALE GETİRİYORUZ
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
        classes: classes,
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
        const auth = getAdminAuth();
        const db = getAdminDb();

        if (schoolName) {
            const schoolsRef = db.collection('schools');
            const schoolQuery = await schoolsRef.where('name', '==', schoolName).limit(1).get();
            if (schoolQuery.empty) {
                await schoolsRef.add({ name: schoolName });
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
            const updatePayload: any = { displayName };
            if (password) {
                updatePayload.password = password;
            }
            
            if (Object.keys(updatePayload).length > 0) {
              await auth.updateUser(uid, updatePayload);
            }
            
            const userDocRef = db.collection('users').doc(uid);
            const firestoreUpdate: Record<string, any> = {
                displayName,
                role,
                class: className || '',
                schoolName: schoolName || '',
                score: score || 0,
            };
            if (cleanedUsername) {
                firestoreUpdate.username = cleanedUsername;
            }
            await userDocRef.update(firestoreUpdate);

        } else { // Yeni Kayıt
            if (!password) {
                return { success: false, error: 'Yeni kullanıcı için şifre zorunludur.' };
            }
            
            const finalEmail = email || `${normalizeNameToEmailLocalPart(displayName)}@degerleroyunu.com`;
            const finalUsername = cleanedUsername || await ensureUniqueUsername(db, displayName);
            
            const newUserRecord = await auth.createUser({
                email: finalEmail,
                password,
                displayName,
            });

            const userProfile: Omit<UserProfile, 'uid'> = {
                displayName,
                username: finalUsername,
                email: finalEmail,
                role,
                class: className || '',
                schoolName: schoolName || '',
                score: 0,
                createdAt: FieldValue.serverTimestamp() as any, 
                ownedItems: [],
            };
            
            await db.collection('users').doc(newUserRecord.uid).set(userProfile);
        }
        return { success: true };
    } catch (error: any) {
        console.error("Error saving user: ", error);
        return { success: false, error: error.message };
    }
}

export async function bulkAddStudents(names: string[], className: string, schoolName: string, teacherId?: string | null): Promise<{ success: boolean; error?: string, successCount?: number }> {
    if (!names || names.length === 0) {
        return { success: false, error: "Eklenecek öğrenci adı bulunamadı." };
    }
    
    const auth = getAdminAuth();
    const db = getAdminDb();

    if (schoolName) {
        const schoolsRef = db.collection('schools');
        const schoolQuery = await schoolsRef.where('name', '==', schoolName).limit(1).get();
        if (schoolQuery.empty) {
            await schoolsRef.add({ name: schoolName });
        }
    }

    const existingUsernameSnap = await db.collection('users').select('username').get();
    const takenUsernames = new Set<string>(
        existingUsernameSnap.docs
            .map(d => normalizeUsernameInput((d.data() as any).username || ''))
            .filter(Boolean)
    );

    const successfulCreations: any[] = [];
    const failedCreations: any[] = [];

    for (const name of names) {
        const finalDisplayName = name.trim();
        if (!finalDisplayName) continue;

        const email = `${normalizeNameToEmailLocalPart(finalDisplayName)}@degerleroyunu.com`;
        const password = '123456'; 
        const generatedUsername = await ensureUniqueUsername(db, finalDisplayName, undefined, takenUsernames);

        try {
            const userRecord = await auth.createUser({
                email,
                password,
                displayName: finalDisplayName,
            });

            const userProfile: Omit<UserProfile, 'uid'> = {
                displayName: finalDisplayName,
                username: generatedUsername,
                email,
                role: 'student',
                class: className,
                schoolName: schoolName,
                score: 0,
                createdAt: FieldValue.serverTimestamp() as any,
                ownedItems: [],
                teacherId: teacherId || undefined,
            };
            
            successfulCreations.push({ uid: userRecord.uid, profile: userProfile });
        } catch (error: any) {
             if (error.code === 'auth/email-already-exists') {
                try {
                    const existingUser = await auth.getUserByEmail(email);
                    const userDoc = await db.collection('users').doc(existingUser.uid).get();
                    if (!userDoc.exists) {
                         const userProfile: Omit<UserProfile, 'uid'> = {
                            displayName: finalDisplayName, username: generatedUsername, email, role: 'student', class: className, schoolName, score: 0, createdAt: FieldValue.serverTimestamp() as any, ownedItems: [], teacherId: teacherId || undefined,
                        };
                        successfulCreations.push({ uid: existingUser.uid, profile: userProfile });
                    }
                } catch (e) {
                     failedCreations.push({ name, reason: `Kullanıcı zaten var ama profili oluşturulamadı: ${e}` });
                }
            } else {
                failedCreations.push({ name, reason: error.message });
            }
        }
    }
    
    if (successfulCreations.length > 0) {
        const batch = db.batch();
        successfulCreations.forEach(({ uid, profile }) => {
            const userRef = db.collection('users').doc(uid);
            batch.set(userRef, profile);
        });
        await batch.commit();
    }

    if (failedCreations.length > 0) {
        console.error("Bulk add failures:", failedCreations);
        return { 
            success: false, 
            error: `${failedCreations.length} öğrenci oluşturulamadı. Lütfen isimleri kontrol edin.`,
            successCount: successfulCreations.length 
        };
    }

    return { success: true, successCount: successfulCreations.length };
}

export async function addStudentToClass(displayName: string, className: string, teacherId: string | null = null): Promise<{ success: boolean; error?: string; newUser?: UserProfile }> {
    const finalDisplayName = displayName.trim();
    if (!finalDisplayName) {
        return { success: false, error: "Öğrenci adı boş olamaz." };
    }
    
    try {
        const db = getAdminDb();
        const docRef = db.collection("users").doc();
        
        const newUserProfile: Omit<UserProfile, 'uid'> = {
            displayName: finalDisplayName,
            email: `${docRef.id}@guest.degerleroyunu.app`,
            role: 'guest',
            class: className,
            score: 0,
            createdAt: FieldValue.serverTimestamp() as any,
            teacherId: teacherId || undefined,
            ownedItems: [],
        };

        await docRef.set(newUserProfile);
        
        const serializableNewUser: UserProfile = {
            ...newUserProfile,
            uid: docRef.id,
            createdAt: new Date().toISOString(),
        };
        
        saveLocalGuestStudent(serializableNewUser).catch(err => console.warn("Failed saving to local guest students file:", err));
        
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
        const db = getAdminDb();
        const userDocRef = db.collection('users').doc(uid);
        await userDocRef.update({ role: 'student' });
        return { success: true };
    } catch (error: any) {
        console.error("Error approving student:", error);
        return { success: false, error: 'Öğrenci onaylanırken bir hata oluştu.' };
    }
}

export async function updateStudentClass(studentId: string, newClassName: string) {
    try {
      const db = getAdminDb();
      await db.collection('users').doc(studentId).update({
        class: newClassName
      });
      return { success: true };
    } catch (error: any) {
      console.error("Error updating student class:", error);
      return { success: false, error: "Sınıf güncellenirken bir hata oluştu." };
    }
}

// --- DÜZELTİLMİŞ PUAN EKLEME FONKSİYONU (KORUNDU) ---
export async function addStudentScore(uid: string, scoreToAdd: number, reason: string): Promise<{ success: boolean; error?: string }> {
    if (!uid) {
        return { success: false, error: "Öğrenci ID'si bulunamadı." };
    }

    try {
        const db = getAdminDb();
        const userRef = db.collection('users').doc(uid);
        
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
            createdAt: FieldValue.serverTimestamp()
        });

        await batch.commit();

        return { success: true };
    } catch (error: any) {
        console.error("Error adding score:", error);
        return { success: false, error: "Puan eklenirken bir hata oluştu." };
    }
}