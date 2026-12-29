'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Loader2,
  Info,
  User,
  Lock,
  ArrowLeft,
  LogIn,
  UserPlus,
  Sparkles,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import { normalizeUsernameInput } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/auth-context';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import {
  collection,
  doc,
  query,
  where,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  type Query,
  type DocumentReference,
  type DocumentData,
} from 'firebase/firestore';
import type { UserProfile } from '@/lib/types';

type LoginCandidate = {
  uid?: string;
  email: string;
  profile?: UserProfile;
};

function sanitizeLoginIdentifier(raw: string): string {
  return (raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getRedirectPath(role?: UserProfile['role']): string {
  return role === 'teacher' || role === 'superadmin' ? '/' : '/student';
}

function getAuthErrorMessage(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Kullanıcı adı, e-posta veya şifre hatalı.';
    case 'auth/invalid-email':
      return 'E-posta adresi formatı geçersiz.';
    case 'auth/too-many-requests':
      return 'Çok fazla başarısız deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı kurulamadı. Bağlantınızı kontrol edip tekrar deneyin.';
    case 'auth/user-disabled':
      return 'Bu hesap devre dışı bırakılmış. Lütfen öğretmeninizle iletişime geçin.';
    default:
      return 'Giriş sırasında bir hata oluştu. Lütfen tekrar deneyin.';
  }
}

async function getDocsPreferServer(q: Query<DocumentData>) {
  try {
    return await getDocsFromServer(q);
  } catch (err: any) {
    if (err?.code === 'unavailable' || err?.code === 'failed-precondition') {
      return await getDocs(q);
    }
    throw err;
  }
}

async function getDocPreferServer(ref: DocumentReference<DocumentData>) {
  try {
    return await getDocFromServer(ref);
  } catch (err: any) {
    if (err?.code === 'unavailable' || err?.code === 'failed-precondition') {
      return await getDoc(ref);
    }
    throw err;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading, establishSession, logout } = useAuth();

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginAttemptFailed, setLoginAttemptFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    'Kullanıcı adınızı, e-posta adresinizi veya şifrenizi kontrol edip tekrar deneyin.'
  );
  const [pendingApproval, setPendingApproval] = useState(false);
  const [pendingRedirect, setPendingRedirect] = useState<{ uid: string; path: string } | null>(null);

  const submitLockRef = useRef(false);

  // If in static mode, redirect to home immediately.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
      router.replace('/');
    }
  }, [router]);

  // Redirect once AuthContext holds the signed-in user with a verified role.
  useEffect(() => {
    if (!pendingRedirect) return;
    if (user?.uid === pendingRedirect.uid && user?.role && user.role !== 'pending') {
      router.replace(pendingRedirect.path);
    }
  }, [pendingRedirect, user, router]);

  // If user already has an active session on /login, send them to their dashboard.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') return;
    if (authLoading || pendingRedirect || submitLockRef.current) return;
    if (user?.uid && user.role && user.role !== 'pending' && auth.currentUser?.uid === user.uid) {
      router.replace(getRedirectPath(user.role));
    }
  }, [authLoading, pendingRedirect, user, router]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;

    setIsLoading(true);
    setLoginAttemptFailed(false);
    setPendingApproval(false);
    setErrorMessage(
      'Kullanıcı adınızı, e-posta adresinizi veya şifrenizi kontrol edip tekrar deneyin.'
    );

    const formData = new FormData(e.currentTarget);
    const loginInput = sanitizeLoginIdentifier((formData.get('login-identifier') as string) || '');
    const password = (formData.get('password') as string) || '';
    const normalizedUsername = normalizeUsernameInput(loginInput);

    if (!loginInput || !password) {
      toast({
        title: 'Eksik Bilgi',
        description: 'Lütfen tüm alanları doldurun.',
        variant: 'destructive',
      });
      setIsLoading(false);
      submitLockRef.current = false;
      return;
    }

    let redirectStarted = false;

    try {
      const candidates: LoginCandidate[] = [];
      const seenEmails = new Set<string>();
      let sawPendingOnly = false;

      const addDocCandidates = (docs: Array<{ id: string; data: () => DocumentData }>) => {
        for (const d of docs) {
          const data = d.data() as UserProfile;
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

      // 1. E-posta ile giriş (başında '@' olan kullanıcı adlarını hariç tut)
      if (isEmailInput) {
        const lowerEmail = loginInput.toLowerCase();
        const emailSnap = await getDocsPreferServer(
          query(collection(db, 'users'), where('email', '==', lowerEmail))
        );
        if (!emailSnap.empty) {
          addDocCandidates(emailSnap.docs);
        } else if (loginInput !== lowerEmail) {
          const rawEmailSnap = await getDocsPreferServer(
            query(collection(db, 'users'), where('email', '==', loginInput))
          );
          if (!rawEmailSnap.empty) {
            addDocCandidates(rawEmailSnap.docs);
          }
        }
      }

      // 2. Kullanıcı Adı ile giriş ('@kullanici' veya büyük/küçük harf duyarsız)
      if (candidates.length === 0 && !isEmailInput && normalizedUsername) {
        const usernameSnap = await getDocsPreferServer(
          query(collection(db, 'users'), where('username', '==', normalizedUsername))
        );
        if (!usernameSnap.empty) {
          addDocCandidates(usernameSnap.docs);
        } else if (loginInput !== normalizedUsername && !loginInput.startsWith('@')) {
          const rawSnap = await getDocsPreferServer(
            query(collection(db, 'users'), where('username', '==', loginInput))
          );
          if (!rawSnap.empty) {
            addDocCandidates(rawSnap.docs);
          }
        }
      }

      // 3. Ad Soyad ile giriş (eski kayıtlar ve öğretmen panelinden eklenenler için uyumluluk)
      if (candidates.length === 0 && !isEmailInput && !loginInput.startsWith('@')) {
        const exactSnap = await getDocsPreferServer(
          query(collection(db, 'users'), where('displayName', '==', loginInput))
        );
        if (!exactSnap.empty) {
          addDocCandidates(exactSnap.docs);
        }

        if (candidates.length === 0) {
          const titleCased = loginInput
            .split(/\s+/)
            .filter(Boolean)
            .map(
              (word) =>
                word.charAt(0).toLocaleUpperCase('tr-TR') +
                word.slice(1).toLocaleLowerCase('tr-TR')
            )
            .join(' ');
          if (titleCased && titleCased !== loginInput) {
            const titledSnap = await getDocsPreferServer(
              query(collection(db, 'users'), where('displayName', '==', titleCased))
            );
            if (!titledSnap.empty) {
              addDocCandidates(titledSnap.docs);
            }
          }
        }

        if (candidates.length === 0) {
          const upperCased = loginInput.toLocaleUpperCase('tr-TR');
          if (upperCased && upperCased !== loginInput) {
            const upperSnap = await getDocsPreferServer(
              query(collection(db, 'users'), where('displayName', '==', upperCased))
            );
            if (!upperSnap.empty) {
              addDocCandidates(upperSnap.docs);
            }
          }
        }
      }

      // E-posta sorgusu boş dönse bile (ör. büyük/küçük harf farkı) Firebase Auth ile doğrudan dene
      if (isEmailInput && candidates.length === 0 && !sawPendingOnly) {
        const directEmail = loginInput.trim();
        candidates.push({ email: directEmail });
      }

      if (candidates.length === 0) {
        if (sawPendingOnly) {
          setPendingApproval(true);
          return;
        }
        const msg = 'Kullanıcı adı, e-posta veya şifre hatalı.';
        setErrorMessage(msg);
        setLoginAttemptFailed(true);
        toast({
          title: 'Giriş Hatası',
          description: msg,
          variant: 'destructive',
        });
        return;
      }

      let signedInCredential: Awaited<ReturnType<typeof signInWithEmailAndPassword>> | null = null;
      let matchedCandidate: LoginCandidate | null = null;
      let lastAuthError: any = null;

      for (const candidate of candidates) {
        try {
          signedInCredential = await signInWithEmailAndPassword(auth, candidate.email, password);
          matchedCandidate = candidate;
          break;
        } catch (err: any) {
          lastAuthError = err;
          if (
            err?.code === 'auth/too-many-requests' ||
            err?.code === 'auth/network-request-failed' ||
            err?.code === 'auth/user-disabled'
          ) {
            break;
          }
        }
      }

      if (!signedInCredential) {
        const msg = getAuthErrorMessage(lastAuthError?.code);
        setErrorMessage(msg);
        setLoginAttemptFailed(true);
        toast({
          title: 'Giriş Hatası',
          description: msg,
          variant: 'destructive',
        });
        return;
      }

      // Oturum açıldıktan sonra güncel kullanıcı belgesini doğrula
      let profile: UserProfile | null =
        matchedCandidate?.uid === signedInCredential.user.uid && matchedCandidate?.profile
          ? matchedCandidate.profile
          : null;

      if (!profile || !profile.role) {
        const userSnap = await getDocPreferServer(doc(db, 'users', signedInCredential.user.uid));
        if (userSnap.exists()) {
          profile = { ...(userSnap.data() as UserProfile), uid: signedInCredential.user.uid };
        }
      }

      if (!profile || !profile.role) {
        await logout();
        const msg = 'Kullanıcı profili bulunamadı. Lütfen öğretmeninizle iletişime geçin.';
        setErrorMessage(msg);
        setLoginAttemptFailed(true);
        toast({
          title: 'Giriş Hatası',
          description: msg,
          variant: 'destructive',
        });
        return;
      }

      if (profile.role === 'pending') {
        await logout();
        setPendingApproval(true);
        return;
      }

      // Oturum çerezini yaz ve AuthContext'i yönlendirmeden önce hazırla
      await establishSession(signedInCredential.user, profile);

      toast({
        title: 'Giriş Başarılı!',
        description: 'Panele yönlendiriliyorsunuz...',
      });

      redirectStarted = true;
      setPendingRedirect({
        uid: signedInCredential.user.uid,
        path: getRedirectPath(profile.role),
      });
    } catch (error) {
      console.error('Login process error:', error);
      const msg = 'Giriş sırasında bir sorun oluştu. Lütfen tekrar deneyin.';
      setErrorMessage(msg);
      setLoginAttemptFailed(true);
      toast({
        title: 'Beklenmedik Hata',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      if (!redirectStarted) {
        setIsLoading(false);
        submitLockRef.current = false;
      }
    }
  };

  if (process.env.NEXT_PUBLIC_STATIC_BUILD === 'true') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff]">
        <Loader2 className="h-12 w-12 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 relative selection:bg-emerald-100 overflow-x-clip">
      {/* Ferah Pastel Arka Plan Işıkları (Ana Sayfa İle Uyumlu) */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-36 left-1/3 w-[520px] h-[360px] bg-emerald-200/35 rounded-full blur-[110px]" />
        <div className="absolute top-1/3 -right-28 w-[380px] h-[380px] bg-sky-200/35 rounded-full blur-[110px]" />
        <div className="absolute bottom-0 -left-24 w-[360px] h-[320px] bg-indigo-200/30 rounded-full blur-[100px]" />
      </div>

      {/* Yapışkan Üst Bar */}
      <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)]">
        <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0 group">
            <div className="relative h-9 w-9 sm:h-11 sm:w-11 overflow-hidden rounded-xl sm:rounded-2xl shadow-sm border-2 border-slate-200/80 bg-white shrink-0">
              <Image
                src="/logo.png"
                alt="Din Dersi Atölyesi Logo"
                fill
                priority
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-xl font-headline font-black tracking-tight leading-tight truncate bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700">
                Din Dersi Atölyesi
              </h1>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hidden sm:block leading-tight">
                Dijital Öğrenme Platformu
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/"
              aria-label="Ana Sayfa"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-700 font-extrabold text-xs sm:text-sm transition-all active:translate-y-[1px]"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 shrink-0" />
              <span className="hidden sm:inline">Ana Sayfa</span>
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-9 sm:h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 border-2 border-emerald-600 border-b-[3px] border-b-emerald-800 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-all active:translate-y-[1px]"
            >
              <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Kayıt Ol</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Merkez Giriş Alanı */}
      <main className="flex-1 flex items-center justify-center px-3.5 sm:px-6 py-6 sm:py-10 relative z-10">
        <div className="w-full max-w-md space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-300">
          {/* Ana Sayfa Hero İle Uyumlu Karşılama Şeridi */}
          <div className="relative rounded-3xl overflow-hidden border-2 border-emerald-300/50 border-b-[5px] border-b-indigo-950/40 bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-700 p-5 sm:p-6 shadow-[0_14px_34px_-12px_rgba(16,185,129,0.35)] text-white">
            <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10 blur-2xl pointer-events-none" />
            <div className="relative z-10 flex items-center gap-3.5 sm:gap-4">
              <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-white p-1.5 shadow-md border-2 border-white/80 shrink-0 overflow-hidden">
                <Image
                  src="/logo.png"
                  alt="Din Dersi Atölyesi"
                  fill
                  className="object-cover rounded-xl"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-extrabold uppercase tracking-wider text-emerald-50">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>Hoş Geldiniz</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-headline font-black tracking-tight leading-tight">
                  Hesabına Giriş Yap
                </h2>
                <p className="text-xs text-emerald-50/90 font-medium leading-snug">
                  Ders notlarına, oyunlara ve sınıf etkinliklerine kaldığın yerden devam et.
                </p>
              </div>
            </div>
          </div>

          {/* Giriş Form Kartı */}
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.16)] p-5 sm:p-7 space-y-5">
            {loginAttemptFailed && (
              <div className="bg-rose-50 border-2 border-rose-200 rounded-2xl p-3.5 flex items-start gap-3 animate-in slide-in-from-top-2">
                <Info className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-extrabold text-rose-900 text-sm">Giriş Başarısız</h3>
                  <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
                    {errorMessage}
                  </p>
                </div>
              </div>
            )}

            {pendingApproval && (
              <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 flex items-start gap-3 animate-in slide-in-from-top-2">
                <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-extrabold text-amber-900 text-sm">Onay Bekleniyor</h3>
                  <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                    Hesabınız henüz öğretmeniniz tarafından onaylanmamış. Lütfen daha sonra tekrar
                    deneyin.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
              {/* Kullanıcı Adı / E-posta / Ad Soyad */}
              <div className="space-y-1.5 group">
                <Label
                  htmlFor="login-identifier"
                  className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                >
                  Kullanıcı Adı, E-posta veya Ad Soyad
                </Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                  <Input
                    id="login-identifier"
                    name="login-identifier"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Örn: ahmet123 veya e-posta"
                    className="pl-10 sm:pl-11 bg-slate-50/80 focus:bg-white border-2 border-slate-200 text-slate-900 placeholder:text-slate-400 h-12 rounded-2xl focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 transition-all text-sm sm:text-base font-medium"
                  />
                </div>
              </div>

              {/* Şifre */}
              <div className="space-y-1.5 group">
                <Label
                  htmlFor="password"
                  className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                >
                  Şifre
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="pl-10 sm:pl-11 pr-11 bg-slate-50/80 focus:bg-white border-2 border-slate-200 text-slate-900 placeholder:text-slate-400 h-12 rounded-2xl focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 transition-all text-sm sm:text-base font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Giriş Yap Butonu */}
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-white font-extrabold text-base sm:text-lg rounded-2xl shadow-md shadow-emerald-600/20 border-2 border-emerald-600 border-b-[4px] border-b-emerald-800 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Giriş Yapılıyor...
                  </>
                ) : (
                  <>
                    <LogIn className="mr-2 h-5 w-5" /> Başla
                  </>
                )}
              </Button>
            </form>

            {/* Alt Bağlantılar */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-xl transition-colors w-full sm:w-auto justify-center whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span>Hesabın yok mu? Kayıt Ol</span>
              </Link>

              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-bold text-slate-500 hover:text-slate-800 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors w-full sm:w-auto justify-center whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>Ana Sayfaya Dön</span>
              </Link>
            </div>
          </div>

          {/* Alt Bilgi Notu */}
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 text-center">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>MEB Müfredatına Tam Uyumlu · 5–8. Sınıf &amp; Elifba</span>
          </div>
        </div>
      </main>
    </div>
  );
}