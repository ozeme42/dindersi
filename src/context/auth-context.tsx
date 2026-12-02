
'use client';

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { onIdTokenChanged, User } from 'firebase/auth';
import { doc, getDoc, DocumentData, Timestamp, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';

export interface AuthUser extends User {
    username?: string;
    role?: 'student' | 'teacher' | 'superadmin' | 'guest' | 'pending';
    ownedItems?: string[];
    equippedFrameUrl?: string | null;
    equippedBadgeId?: string | null;
    class?: string;
    schoolName?: string;
    schoolId?: string;
    teacherId?: string;
    studentNumber?: string;
    score?: number;
    avatar?: string;
    createdAt?: string;
    uid: string; // Ensure uid is always present
}

type AuthContextType = {
    user: AuthUser | null;
    loading: boolean;
    logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    logout: async () => {},
});

// Helper function to recursively convert Firestore Timestamps to ISO strings
function serializeFirestoreTimestamps(data: any): any {
  if (!data) return data;
  if (Array.isArray(data)) {
    return data.map(serializeFirestoreTimestamps);
  }
  if (data instanceof Timestamp) {
      return data.toDate().toISOString();
  }
  if (typeof data === 'object' && Object.prototype.toString.call(data) === '[object Object]') {
    const newObj: { [key: string]: any } = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        newObj[key] = serializeFirestoreTimestamps(data[key]);
      }
    }
    return newObj;
  }
  return data;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
            // In static mode, simulate a teacher user to grant access
            setUser({
                uid: 'static_teacher',
                displayName: 'Öğretmen (Statik)',
                email: 'teacher@static.com',
                role: 'teacher',
                // Add any other necessary fields with default values
            } as AuthUser);
            setLoading(false);
            return;
        }

        let unsubFromDoc: (() => void) | null = null;

        const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
            if (unsubFromDoc) {
                unsubFromDoc();
                unsubFromDoc = null;
            }

            if (firebaseUser) {
                try {
                    const idToken = await firebaseUser.getIdToken();
                    await fetch('/api/auth/session', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ idToken }),
                    }).catch(() => {});
                } catch {}

                const userDocRef = doc(db, 'users', firebaseUser.uid);
                unsubFromDoc = onSnapshot(userDocRef, (docSnap) => {
                    if (docSnap.exists()) {
                        const firestoreData = docSnap.data();
                        const serializedData = serializeFirestoreTimestamps(firestoreData);
                        
                        setUser({
                            ...firebaseUser,
                            ...serializedData,
                            uid: firebaseUser.uid,
                        } as AuthUser);
                    } else {
                        setUser(firebaseUser as AuthUser);
                    }
                    setLoading(false);
                }, (error) => {
                    console.error("Error fetching user document with onSnapshot:", error);
                    setUser(firebaseUser as AuthUser);
                    setLoading(false);
                });
            } else {
                await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
                setUser(null);
                setLoading(false);
            }
        });

        return () => {
            if (unsubFromDoc) unsubFromDoc();
            unsubscribe();
        };
    }, []);

    const logout = useCallback(async () => {
        try {
            await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
            await auth.signOut();
            setUser(null);
        } catch (e) {
            console.error("Sign out error:", e);
        }
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
