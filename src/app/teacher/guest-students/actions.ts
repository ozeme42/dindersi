'use server';

import { getAdminDb, getAdminAuth } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import type { UserProfile, SchoolClass, School } from "@/lib/types";
import { saveLocalGuestStudent, removeLocalGuestStudent, syncSmartboardDataToFilesAction } from "@/app/teacher/smartboard/sync-actions";
import { deduplicateStudents } from "@/lib/utils";
import { commitBatchInChunks, requireTeacher, serializeFirestoreData } from "@/lib/server-auth";

// --- YARDIMCI: DATA TEMİZLEME (Firestore 'undefined' kabul etmez, 'null' ister) ---
const cleanUndefined = (obj: any): any => {
    const newObj: any = {};
    Object.keys(obj).forEach(key => {
        if (obj[key] === undefined) {
            newObj[key] = null; // Firestore için undefined -> null çevrimi
        } else {
            newObj[key] = obj[key];
        }
    });
    return newObj;
};

// --- YARDIMCI: DATA SERIALIZE (Tarih formatları için) ---
const deepSerialize = (data: any): any => {
    if (data === null || data === undefined) return data;
    if (typeof data === 'object' && 'toDate' in data && typeof data.toDate === 'function') {
        return data.toDate().toISOString();
    }
    if (data instanceof Date) return data.toISOString();
    if (Array.isArray(data)) return data.map(item => deepSerialize(item));
    if (typeof data === 'object') {
        const newData: any = {};
        for (const key of Object.keys(data)) {
            newData[key] = deepSerialize(data[key]);
        }
        return newData;
    }
    return data;
};

// --- İSİM NORMALİZASYONU ---
function normalizeNameToEmailLocalPart(name: string): string {
  if (!name) return 'ogrenci';
  return name.trim().toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, '.')
    .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
    .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9.-]/g, '') || 'ogrenci';
}

// --- VERİ ÇEKME ---
export async function getStudentData(_teacher?: UserProfile): Promise<{ students: UserProfile[], classes: SchoolClass[], schools: School[] }> {
  const db = getAdminDb();
  try {
    const caller = await requireTeacher();
    const [classesSnap, schoolsSnap] = await Promise.all([
      db.collection('classes').orderBy('name', 'asc').get(),
      db.collection('schools').orderBy('name', 'asc').get(),
    ]);

    let usersQuery: FirebaseFirestore.Query = db.collection('users');

    if (caller.role !== 'superadmin') {
        if (caller.schoolName) {
            usersQuery = usersQuery.where('schoolName', '==', caller.schoolName);
        } else {
            usersQuery = usersQuery.where('teacherId', '==', caller.uid);
        }
    }

    const allUsersSnap = await usersQuery.get();
    
    let allUsers = allUsersSnap.docs.map(doc => ({
        uid: doc.id,
        ...serializeFirestoreData(doc.data()),
    } as UserProfile)).filter(user => user.role === 'guest'); 

    allUsers = deduplicateStudents(allUsers);

    const classes = classesSnap.docs.map(doc => ({ id: doc.id, ...serializeFirestoreData(doc.data()) } as SchoolClass));
    
    const schoolSet = new Map<string, School>();
    schoolsSnap.docs.forEach(doc => {
        const d = doc.data();
        if (d.name) schoolSet.set(d.name.toLowerCase(), { id: doc.id, name: d.name });
    });
    const combinedSchools = Array.from(schoolSet.values()).sort((a, b) => a.name.localeCompare(b.name, 'tr'));

    return { students: allUsers, classes, schools: combinedSchools };
  } catch (error) {
    console.error('Veri çekme hatası:', error);
    return { students: [], classes: [], schools: [] };
  }
}

// --- TEKİL EKLEME ---
export async function addGuestStudent(
    displayName: string, 
    className: string, 
    teacherId: string,
    overrideSchoolId?: string, 
    overrideSchoolName?: string
): Promise<{ success: boolean; error?: string; newUser?: UserProfile }> {
    
    const finalDisplayName = displayName.trim();
    if (!finalDisplayName) return { success: false, error: "İsim boş olamaz." };

    try {
        const caller = await requireTeacher();
        const effectiveTeacherId = caller.role === 'superadmin' ? (teacherId || caller.uid) : caller.uid;
        const db = getAdminDb();
        
        // Mükerrer kontrolü: Aynı sınıfta aynı isimde sanal öğrenci var mı?
        const existingSnap = await db.collection("users")
            .where("role", "==", "guest")
            .where("class", "==", className)
            .get();

        const isDuplicate = existingSnap.docs.some(doc => {
            const d = doc.data();
            return (d.displayName || '').trim().toLocaleLowerCase('tr-TR') === finalDisplayName.toLocaleLowerCase('tr-TR') &&
                   (caller.role === 'superadmin' || !caller.schoolName || d.schoolName === caller.schoolName);
        });

        if (isDuplicate) {
            return { success: false, error: `"${finalDisplayName}" adlı sanal öğrenci "${className}" sınıfında zaten kayıtlı.` };
        }

        let schoolName = caller.schoolName || "Tanımsız Okul";
        let schoolId: any = null;

        if (caller.role === 'superadmin' && overrideSchoolName && overrideSchoolId) {
            schoolName = overrideSchoolName;
            schoolId = overrideSchoolId;
        } else {
            const teacherDoc = await db.collection('users').doc(effectiveTeacherId).get();
            const teacherData = teacherDoc.data();
            if (teacherData?.schoolName) schoolName = teacherData.schoolName;
            if (teacherData?.schoolId) schoolId = teacherData.schoolId;
        }

        const docRef = db.collection("users").doc();
        const email = `${normalizeNameToEmailLocalPart(finalDisplayName)}.${docRef.id.substring(0,4)}@guest.degerleroyunu.app`;

        const rawData = {
            displayName: finalDisplayName,
            email,
            role: 'guest',
            class: className,
            score: 0,
            createdAt: FieldValue.serverTimestamp(),
            teacherId: effectiveTeacherId,
            schoolId,
            schoolName,
            ownedItems: [],
        };

        const newUserProfile = cleanUndefined(rawData);

        await docRef.set(newUserProfile);
        
        const createdUser: UserProfile = { 
            ...newUserProfile, 
            uid: docRef.id, 
            createdAt: new Date().toISOString() 
        };

        await saveLocalGuestStudent(createdUser).catch(err => console.warn("Failed saving to local guest-students.json:", err));

        return { 
            success: true, 
            newUser: createdUser
        };
    } catch (error: any) {
        console.error("Add Guest Error:", error);
        return { success: false, error: error.message };
    }
}

// --- TOPLU EKLEME (DÜZELTİLMİŞ & MÜKERRER ENGELLEYİCİ VERSİYON) ---
export async function bulkAddStudents(
    names: string[], 
    className: string, 
    teacherId: string,
    overrideSchoolId?: string,
    overrideSchoolName?: string
): Promise<{ success: boolean; error?: string, successCount?: number }> {
    
    if (!names || names.length === 0) return { success: false, error: "Liste boş." };
    
    const db = getAdminDb();
    
    try {
        const caller = await requireTeacher();
        const effectiveTeacherId = caller.role === 'superadmin' ? (teacherId || caller.uid) : caller.uid;

        // Girdi listesindeki mükerrerleri temizle
        const uniqueNames: string[] = [];
        const seenInInput = new Set<string>();
        for (const n of names) {
            const clean = n.trim();
            if (!clean) continue;
            const norm = clean.toLocaleLowerCase('tr-TR');
            if (!seenInInput.has(norm)) {
                seenInInput.add(norm);
                uniqueNames.push(clean);
            }
        }

        if (uniqueNames.length === 0) return { success: false, error: "Geçerli isim bulunamadı." };

        let schoolName = caller.schoolName || "Tanımsız Okul";
        let schoolId: any = null;

        if (caller.role === 'superadmin' && overrideSchoolName && overrideSchoolId) {
            schoolName = overrideSchoolName;
            schoolId = overrideSchoolId;
        } else {
            const teacherDoc = await db.collection('users').doc(effectiveTeacherId).get();
            const teacherData = teacherDoc.data();
            if (teacherData?.schoolName) schoolName = teacherData.schoolName;
            if (teacherData?.schoolId) schoolId = teacherData.schoolId;
        }

        // Firestore'daki mevcut sanal öğrencileri kontrol et (aynı okul ve sınıftakiler)
        const existingSnap = await db.collection('users')
            .where('role', '==', 'guest')
            .where('class', '==', className)
            .get();

        const existingNames = new Set(
            existingSnap.docs
                .filter(doc => caller.role === 'superadmin' || !schoolName || doc.data().schoolName === schoolName)
                .map(doc => (doc.data().displayName || '').trim().toLocaleLowerCase('tr-TR'))
        );

        const toCreate: Array<{ ref: FirebaseFirestore.DocumentReference; data: any }> = [];
        
        for (const cleanName of uniqueNames) {
            if (existingNames.has(cleanName.toLocaleLowerCase('tr-TR'))) {
                continue;
            }

            const userRef = db.collection('users').doc();
            const randomSuffix = userRef.id.substring(0, 4);
            const email = `${normalizeNameToEmailLocalPart(cleanName)}.${randomSuffix}@guest.degerleroyunu.app`;

            const rawUser = {
                displayName: cleanName,
                email,
                role: 'guest', 
                class: className,
                schoolName,
                schoolId,
                score: 0,
                createdAt: FieldValue.serverTimestamp(),
                ownedItems: [],
                teacherId: effectiveTeacherId,
            };

            toCreate.push({ ref: userRef, data: cleanUndefined(rawUser) });
            existingNames.add(cleanName.toLocaleLowerCase('tr-TR'));
        }

        if (toCreate.length > 0) {
            await commitBatchInChunks(db, toCreate, (batch, item) => {
                batch.set(item.ref, item.data);
            });
            await syncSmartboardDataToFilesAction().catch(() => {});
            return { success: true, successCount: toCreate.length };
        }
        return { success: false, error: "Girdiğiniz isimler bu sınıfta zaten kayıtlı." };

    } catch(e: any) {
        console.error("Bulk Add Critical Error:", e);
        return { success: false, error: "Sunucu hatası: " + e.message };
    }
}

// --- SİLME VE GÜNCELLEME ---
export async function deleteBulkGuestStudents(userIds: string[]): Promise<{ success: boolean, error?: string }> {
    if (!userIds.length) return { success: false, error: "Seçim yok." };
    const db = getAdminDb();
    const auth = getAdminAuth();
    try {
        const caller = await requireTeacher();
        const refs = userIds.map(uid => db.collection('users').doc(uid));
        const snaps = await db.getAll(...refs);
        const allowedIds = snaps
            .filter(s => {
                if (!s.exists) return false;
                if (caller.role === 'superadmin') return true;
                const d = s.data();
                return d?.schoolName === caller.schoolName || d?.teacherId === caller.uid;
            })
            .map(s => s.id);

        if (!allowedIds.length) {
            return { success: false, error: 'Silme yetkiniz olan öğrenci bulunamadı.' };
        }

        await commitBatchInChunks(db, allowedIds, (batch, uid) => {
            batch.delete(db.collection("users").doc(uid));
        });

        for (const uid of allowedIds) {
            try { await auth.deleteUser(uid); } catch {}
            await removeLocalGuestStudent(uid).catch(() => {});
        }
        return { success: true };
    } catch(e: any) { return { success: false, error: e.message }; }
}

export async function updateStudentClass(studentId: string, newClassName: string) {
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const ref = db.collection('users').doc(studentId);
        const snap = await ref.get();
        if (!snap.exists) return { success: false, error: 'Öğrenci bulunamadı.' };
        const d = snap.data();
        if (caller.role !== 'superadmin' && d?.schoolName !== caller.schoolName && d?.teacherId !== caller.uid) {
            return { success: false, error: 'Bu öğrenciyi güncelleme yetkiniz yok.' };
        }
        await ref.update({ class: newClassName });
        await syncSmartboardDataToFilesAction().catch(() => {});
        return { success: true };
    } catch (e: any) { return { success: false, error: e.message }; }
}

export async function bulkUpdateGuestStudents(studentIds: string[], updates: any) {
    if (!studentIds.length) return { success: false, error: "Seçim yok." };
    try {
        const caller = await requireTeacher();
        const db = getAdminDb();
        const refs = studentIds.map(id => db.collection('users').doc(id));
        const snaps = await db.getAll(...refs);
        const allowedIds = snaps
            .filter(s => s.exists && (caller.role === 'superadmin' || s.data()?.schoolName === caller.schoolName || s.data()?.teacherId === caller.uid))
            .map(s => s.id);

        if (!allowedIds.length) return { success: false, error: 'Güncelleme yetkiniz olan öğrenci bulunamadı.' };

        const updateData: any = {};
        if (updates.className) updateData.class = updates.className;
        if (caller.role === 'superadmin' && updates.schoolId && updates.schoolName) {
            updateData.schoolId = updates.schoolId;
            updateData.schoolName = updates.schoolName;
        }
        
        await commitBatchInChunks(db, allowedIds, (batch, id) => {
            batch.update(db.collection("users").doc(id), updateData);
        });
        await syncSmartboardDataToFilesAction().catch(() => {});
        return { success: true };
    } catch (e: any) { return { success: false, error: e.message }; }
}

export async function saveUser(data: any): Promise<{ success: boolean; error?: string }> {
    const { uid, displayName, role, class: className, schoolName, password } = data;
    try {
        const caller = await requireTeacher();
        if (caller.role !== 'superadmin' && (role === 'teacher' || role === 'superadmin')) {
            return { success: false, error: 'Yetkisiz rol ataması.' };
        }
        const db = getAdminDb();
        const auth = getAdminAuth();
        if(uid) {
             const ref = db.collection('users').doc(uid);
             const snap = await ref.get();
             if (!snap.exists) return { success: false, error: 'Kullanıcı bulunamadı.' };
             const d = snap.data();
             if (caller.role !== 'superadmin' && d?.schoolName !== caller.schoolName && d?.teacherId !== caller.uid) {
                 return { success: false, error: 'Bu kullanıcıyı düzenleme yetkiniz yok.' };
             }
             try {
                 if(password) await auth.updateUser(uid, { password });
                 await auth.updateUser(uid, { displayName });
             } catch {}
             
             const updatePayload = cleanUndefined({
                 displayName,
                 role,
                 class: className,
                 schoolName: caller.role === 'superadmin' ? schoolName : (caller.schoolName || schoolName),
             });
             await ref.update(updatePayload);
             if (role === 'guest') {
                 await syncSmartboardDataToFilesAction().catch(() => {});
             }
        }
        return { success: true };
    } catch(e:any) { return { success: false, error: e.message }; }
}