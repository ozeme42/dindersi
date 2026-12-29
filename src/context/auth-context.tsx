'use client';

import { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from 'react';
import { onIdTokenChanged, User } from 'firebase/auth';
import { doc, getDocFromServer, Timestamp, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import type { UserProfile } from '@/lib/types';

export type ProfileStatus = 'loading' | 'ready' | 'missing' | 'error';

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
    profileStatus: ProfileStatus;
    logout: () => Promise<void>;
    establishSession: (firebaseUser: User, prefetchedProfile?: Partial<UserProfile> | null) => Promise<void>;
    retryProfileLoad: () => void;
};

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    profileStatus: 'loading',
    logout: async () => {},
    establishSession: async () => {},
    retryProfileLoad: () => {},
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

function buildAuthUser(firebaseUser: User, firestoreData?: Record<string, any> | null): AuthUser {
    if (!firestoreData) {
        return firebaseUser as AuthUser;
    }
    const serializedData = serializeFirestoreTimestamps(firestoreData);
    return {
        ...firebaseUser,
        ...serializedData,
        uid: firebaseUser.uid,
    } as AuthUser;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [profileStatus, setProfileStatus] = useState<ProfileStatus>('loading');

    const runIdRef = useRef(0);
    const currentUidRef = useRef<string | null>(null);
    const activeSnapshotUidRef = useRef<string | null>(null);
    const userRef = useRef<AuthUser | null>(null);
    const unsubFromDocRef = useRef<(() => void) | null>(null);
    const sessionAbortRef = useRef<AbortController | null>(null);
    const lastSyncedTokenRef = useRef<string | null>(null);
    const inFlightSessionRef = useRef<{ token: string; promise: Promise<void> } | null>(null);

    const setUserSynced = useCallback((nextUser: AuthUser | null) => {
        userRef.current = nextUser;
        setUser(nextUser);
    }, []);

    const cancelSessionRequest = useCallback(() => {
        if (sessionAbortRef.current) {
            sessionAbortRef.current.abort();
            sessionAbortRef.current = null;
        }
    }, []);

    const syncSessionCookie = useCallback(async (firebaseUser: User, force = false) => {
        try {
            const idToken = await firebaseUser.getIdToken();
            if (!force && lastSyncedTokenRef.current === idToken) {
                return;
            }
            if (inFlightSessionRef.current && inFlightSessionRef.current.token === idToken) {
                await inFlightSessionRef.current.promise;
                return;
            }

            cancelSessionRequest();
            const controller = new AbortController();
            sessionAbortRef.current = controller;
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const promise = fetch('/api/auth/session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken }),
                signal: controller.signal,
            })
                .then((res) => {
                    if (res.ok && auth.currentUser?.uid === firebaseUser.uid) {
                        lastSyncedTokenRef.current = idToken;
                    }
                })
                .catch(() => {})
                .finally(() => {
                    clearTimeout(timeoutId);
                    if (sessionAbortRef.current === controller) {
                        sessionAbortRef.current = null;
                    }
                    if (inFlightSessionRef.current?.token === idToken) {
                        inFlightSessionRef.current = null;
                    }
                });

            inFlightSessionRef.current = { token: idToken, promise };
            await promise;
        } catch {
            // İstemci oturumu çerez senkronizasyonu geçici olarak başarısız olsa da çalışmaya devam eder
        }
    }, [cancelSessionRequest]);

    const clearSessionCookie = useCallback(async () => {
        cancelSessionRequest();
        lastSyncedTokenRef.current = null;
        inFlightSessionRef.current = null;
        try {
            await fetch('/api/auth/session', { method: 'DELETE' });
        } catch {}
    }, [cancelSessionRequest]);

    const subscribeToUserProfile = useCallback((firebaseUser: User, runId: number) => {
        if (unsubFromDocRef.current) {
            unsubFromDocRef.current();
            unsubFromDocRef.current = null;
        }

        const userDocRef = doc(db, 'users', firebaseUser.uid);
        activeSnapshotUidRef.current = firebaseUser.uid;
        let serverVerifyStarted = false;

        const verifyFromServer = async () => {
            if (serverVerifyStarted) return;
            serverVerifyStarted = true;
            try {
                const serverSnap = await getDocFromServer(userDocRef);
                if (runId !== runIdRef.current || auth.currentUser?.uid !== firebaseUser.uid) return;
                if (serverSnap.exists()) {
                    setUserSynced(buildAuthUser(firebaseUser, serverSnap.data()));
                    setProfileStatus('ready');
                } else {
                    setUserSynced(firebaseUser as AuthUser);
                    setProfileStatus('missing');
                }
                setLoading(false);
            } catch (err) {
                if (runId !== runIdRef.current || auth.currentUser?.uid !== firebaseUser.uid) return;
                console.error('Error verifying user profile from server:', err);
                // Mevcut geçerli bir kullanıcı profili varsa silip çıkış yaptırma
                if (userRef.current?.uid === firebaseUser.uid && userRef.current?.role) {
                    setProfileStatus('ready');
                } else {
                    setUserSynced(firebaseUser as AuthUser);
                    setProfileStatus('error');
                }
                setLoading(false);
            }
        };

        unsubFromDocRef.current = onSnapshot(
            userDocRef,
            (docSnap) => {
                if (runId !== runIdRef.current || auth.currentUser?.uid !== firebaseUser.uid) return;

                if (docSnap.exists()) {
                    setUserSynced(buildAuthUser(firebaseUser, docSnap.data()));
                    setProfileStatus('ready');
                    setLoading(false);
                } else if (docSnap.metadata.fromCache) {
                    // IndexedDB önbelleğinde henüz belge yoksa kullanıcıyı çıkışa atmadan önce sunucuyu doğrula
                    void verifyFromServer();
                } else {
                    setUserSynced(firebaseUser as AuthUser);
                    setProfileStatus('missing');
                    setLoading(false);
                }
            },
            (error) => {
                if (runId !== runIdRef.current || auth.currentUser?.uid !== firebaseUser.uid) return;
                console.error('Error fetching user document with onSnapshot:', error);
                void verifyFromServer();
            }
        );
    }, [setUserSynced]);

    useEffect(() => {
        if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
            setUserSynced({
                uid: 'static_teacher',
                displayName: 'Öğretmen (Statik)',
                email: 'teacher@static.com',
                role: 'teacher',
            } as AuthUser);
            setProfileStatus('ready');
            setLoading(false);
            return;
        }

        const unsubscribe = onIdTokenChanged(auth, (firebaseUser) => {
            if (firebaseUser) {
                const isSameLoadedUser =
                    currentUidRef.current === firebaseUser.uid &&
                    Boolean(userRef.current?.uid === firebaseUser.uid && userRef.current?.role) &&
                    activeSnapshotUidRef.current === firebaseUser.uid;

                // Saatlik arka plan token yenilemesinde yükleme ekranına dönmeden yalnızca çerezi güncelle
                if (isSameLoadedUser) {
                    void syncSessionCookie(firebaseUser);
                    return;
                }

                const runId = ++runIdRef.current;
                const alreadyHaveRole =
                    userRef.current?.uid === firebaseUser.uid && Boolean(userRef.current?.role);

                currentUidRef.current = firebaseUser.uid;

                if (!alreadyHaveRole) {
                    setLoading(true);
                    setProfileStatus('loading');
                }

                // Oturum çerezi senkronizasyonunu ve profil dinleyicisini paralel başlat
                void syncSessionCookie(firebaseUser);
                subscribeToUserProfile(firebaseUser, runId);
            } else {
                const hadUser = Boolean(currentUidRef.current || userRef.current);
                runIdRef.current += 1;
                if (unsubFromDocRef.current) {
                    unsubFromDocRef.current();
                    unsubFromDocRef.current = null;
                }
                currentUidRef.current = null;
                activeSnapshotUidRef.current = null;
                setUserSynced(null);
                setProfileStatus('missing');
                setLoading(false);

                // Önceden aktif oturum varsa çerezi temizle; başlangıçta boş oturumda yeni giriş isteğiyle yarışmasın
                if (hadUser) {
                    void clearSessionCookie();
                } else {
                    cancelSessionRequest();
                    const controller = new AbortController();
                    sessionAbortRef.current = controller;
                    fetch('/api/auth/session', { method: 'DELETE', signal: controller.signal })
                        .catch(() => {})
                        .finally(() => {
                            if (sessionAbortRef.current === controller) {
                                sessionAbortRef.current = null;
                            }
                        });
                }
            }
        });

        return () => {
            runIdRef.current += 1;
            if (unsubFromDocRef.current) {
                unsubFromDocRef.current();
                unsubFromDocRef.current = null;
            }
            activeSnapshotUidRef.current = null;
            cancelSessionRequest();
            unsubscribe();
        };
    }, [cancelSessionRequest, clearSessionCookie, setUserSynced, subscribeToUserProfile, syncSessionCookie]);

    const establishSession = useCallback(async (
        firebaseUser: User,
        prefetchedProfile?: Partial<UserProfile> | null
    ) => {
        // Yeni oturum çerezini yönlendirmeden önce sunucuya yaz
        await syncSessionCookie(firebaseUser, true);

        if (auth.currentUser?.uid !== firebaseUser.uid) {
            return;
        }

        if (prefetchedProfile && prefetchedProfile.role) {
            currentUidRef.current = firebaseUser.uid;
            setUserSynced(buildAuthUser(firebaseUser, prefetchedProfile as Record<string, any>));
            setProfileStatus('ready');
            setLoading(false);
        }

        // Canlı dinleyici henüz bağlanmadıysa bağla
        if (activeSnapshotUidRef.current !== firebaseUser.uid) {
            const runId = ++runIdRef.current;
            currentUidRef.current = firebaseUser.uid;
            subscribeToUserProfile(firebaseUser, runId);
        }
    }, [setUserSynced, subscribeToUserProfile, syncSessionCookie]);

    const retryProfileLoad = useCallback(() => {
        const current = auth.currentUser;
        if (!current) return;
        const runId = ++runIdRef.current;
        currentUidRef.current = current.uid;
        setLoading(true);
        setProfileStatus('loading');
        void syncSessionCookie(current, true);
        subscribeToUserProfile(current, runId);
    }, [subscribeToUserProfile, syncSessionCookie]);

    const logout = useCallback(async () => {
        try {
            runIdRef.current += 1;
            if (unsubFromDocRef.current) {
                unsubFromDocRef.current();
                unsubFromDocRef.current = null;
            }
            currentUidRef.current = null;
            activeSnapshotUidRef.current = null;
            await clearSessionCookie();
            await auth.signOut();
            setUserSynced(null);
            setProfileStatus('missing');
            setLoading(false);
        } catch (e) {
            console.error('Sign out error:', e);
        }
    }, [clearSessionCookie, setUserSynced]);

    return (
        <AuthContext.Provider value={{ user, loading, profileStatus, logout, establishSession, retryProfileLoad }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);