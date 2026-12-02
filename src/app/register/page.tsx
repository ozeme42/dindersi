'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Loader2,
  User,
  Lock,
  ArrowLeft,
  LogIn,
  UserPlus,
  Mail,
  AtSign,
  ShieldAlert,
  AlertTriangle,
  Sparkles,
  Eye,
  EyeOff,
  CheckCircle2,
  PlusCircle,
  School as SchoolIcon,
  GraduationCap,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  addDoc,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import type { UserProfile, SchoolClass, School } from '@/lib/types';
import { normalizeUsernameInput } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getLeaderboardSettings } from '@/app/leaderboard/actions';

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schools, setSchools] = useState<School[]>([]);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [newSchoolName, setNewSchoolName] = useState('');

  const [requireApproval, setRequireApproval] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);

  const selectedClass = classes.find((c) => c.id === selectedClassId);

  useEffect(() => {
    async function fetchSettings() {
      setSettingsLoading(true);
      try {
        const settings = await getLeaderboardSettings();
        if (settings) {
          setRequireApproval(settings.requireApproval ?? true);
        }
      } catch (e) {
        console.error('Could not fetch registration settings', e);
        setRequireApproval(true);
      } finally {
        setSettingsLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [classesSnapshot, schoolsSnapshot] = await Promise.all([
        getDocs(query(collection(db, 'classes'), orderBy('name', 'asc'))),
        getDocs(query(collection(db, 'schools'), orderBy('name', 'asc'))),
      ]);

      const classesData = classesSnapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() } as SchoolClass)
      );
      setClasses(classesData);

      const schoolsData = schoolsSnapshot.docs
        .map((d) => ({ id: d.id, ...d.data() } as School))
        .filter((school) => school && school.id && school.name && school.name.trim());
      setSchools(schoolsData);
    } catch (error) {
      console.error('Error fetching data: ', error);
      toast({
        title: 'Hata',
        description: 'Sınıf veya okul listesi alınamadı.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const displayName = ((formData.get('display-name') as string) || '').trim();
    const rawUsername = normalizeUsernameInput((formData.get('username') as string) || '');
    const email = ((formData.get('email') as string) || '').trim().toLowerCase();
    const password = formData.get('password') as string;

    if (
      !displayName ||
      !rawUsername ||
      !email ||
      !password ||
      !selectedClassId ||
      !selectedBranch ||
      (!selectedSchoolId && !newSchoolName)
    ) {
      toast({
        title: 'Eksik Bilgi',
        description: 'Lütfen tüm zorunlu alanları doldurun.',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    // Gerçek Ad Soyad kontrolü (en az 2 kelime, her biri en az 2 harf)
    const nameWords = displayName.split(/\s+/).filter(Boolean);
    if (nameWords.length < 2 || displayName.length < 5) {
      toast({
        title: 'Eksik Ad Soyad',
        description:
          'Lütfen gerçek adınızı ve soyadınızı eksiksiz girin (Örn: Ahmet Yılmaz). Tek kelime veya rumuz kabul edilmez.',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    // Anlamsız / troll isim kontrolü
    const meaninglessRegex = /^(asdf|qwer|zxcv|1234|test|deneme|aaa|bbb|ccc)/i;
    if (meaninglessRegex.test(displayName.toLowerCase()) || nameWords.some((w) => w.length < 2)) {
      toast({
        title: 'Geçersiz İsim',
        description:
          'Lütfen gerçek ad ve soyadınızı yazın. Sahte veya anlamsız isimler öğretmen tarafından onaylanmaz.',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    // Kullanıcı adı geçerlilik kontrolü
    const usernameRegex = /^[a-zA-Z0-9_.-]{3,30}$/;
    if (!usernameRegex.test(rawUsername)) {
      toast({
        title: 'Geçersiz Kullanıcı Adı',
        description:
          'Kullanıcı adı 3-30 karakter olmalı; sadece harf, rakam, nokta ve alt çizgi içerebilir (boşluk veya Türkçe karakter içermez).',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    // E-posta format kontrolü
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast({
        title: 'Geçersiz E-posta',
        description: 'Lütfen geçerli bir e-posta adresi girin.',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    if (password.length < 6) {
      toast({
        title: 'Zayıf Şifre',
        description: 'Şifre en az 6 karakter olmalıdır.',
        variant: 'destructive',
      });
      setIsSubmitting(false);
      return;
    }

    try {
      // Kullanıcı adı benzersizlik kontrolü
      const usernameCheckQuery = query(
        collection(db, 'users'),
        where('username', '==', rawUsername)
      );
      const usernameCheckSnap = await getDocs(usernameCheckQuery);
      if (!usernameCheckSnap.empty) {
        toast({
          title: 'Kullanıcı Adı Kullanımda',
          description: `"${rawUsername}" kullanıcı adı zaten alınmış. Lütfen başka bir kullanıcı adı seçin.`,
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      let finalSchoolName = '';
      if (selectedSchoolId === 'new') {
        finalSchoolName = newSchoolName
          .trim()
          .split(' ')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
          .join(' ');
        if (
          finalSchoolName &&
          !schools.some((s) => s.name.toLowerCase() === finalSchoolName.toLowerCase())
        ) {
          try {
            await addDoc(collection(db, 'schools'), { name: finalSchoolName });
          } catch {
            // Öğrenci rolünde doğrudan schools yazma yetkisi yoksa okul adı kullanıcı profilinden okunur
          }
        }
      } else {
        finalSchoolName = schools.find((s) => s.id === selectedSchoolId)?.name || '';
      }

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      const roleForNewUser = requireApproval ? 'pending' : 'student';

      const userProfile: Omit<UserProfile, 'uid'> = {
        displayName,
        username: rawUsername,
        email,
        role: roleForNewUser,
        class: `${selectedClass?.name} - ${selectedBranch}`,
        schoolName: finalSchoolName,
        score: 0,
        createdAt: serverTimestamp(),
        ownedItems: [],
      };

      await setDoc(doc(db, 'users', user.uid), userProfile);
      await signOut(auth);

      toast({
        title: 'Kayıt Başarılı!',
        description:
          'Hesabınız oluşturuldu. ' +
          (roleForNewUser === 'pending'
            ? 'Öğretmeninizin onayı sonrası giriş yapabilirsiniz.'
            : 'Kullanıcı adınız ve şifrenizle hemen giriş yapabilirsiniz.'),
      });
      router.push('/login');
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        toast({
          title: 'E-posta Kullanımda',
          description: 'Bu e-posta adresi ile zaten kayıtlı bir hesap mevcut.',
          variant: 'destructive',
        });
      } else {
        console.error('Registration error:', error);
        toast({
          title: 'Beklenmedik Hata',
          description: 'Kayıt sırasında bir sorun oluştu: ' + (error.message || ''),
          variant: 'destructive',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || settingsLoading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] text-slate-600">
        <Loader2 className="h-11 w-11 animate-spin text-emerald-600" />
        <p className="text-sm font-bold">Kayıt bilgileri hazırlanıyor...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] font-sans text-slate-900 relative selection:bg-emerald-100 overflow-x-clip">
      {/* Ferah Pastel Arka Plan Işıkları */}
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
              href="/login"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-9 sm:h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 border-2 border-emerald-600 border-b-[3px] border-b-emerald-800 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-all active:translate-y-[1px]"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Giriş Yap</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Ana Kayıt Alanı */}
      <main className="flex-1 flex items-center justify-center px-3.5 sm:px-6 py-6 sm:py-10 relative z-10">
        <div className="w-full max-w-xl space-y-4 sm:space-y-5 animate-in fade-in zoom-in-95 duration-300">
          {/* Hero Karşılama Şeridi */}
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
                  <span>Yeni Öğrenci Hesabı</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-headline font-black tracking-tight leading-tight">
                  Aramıza Katıl &amp; Başla
                </h2>
                <p className="text-xs text-emerald-50/90 font-medium leading-snug">
                  Sınıfını seç, bilgilerini gir; özetler, oyunlar ve puan yarışlarına katıl.
                </p>
              </div>
            </div>
          </div>

          {/* Kayıt Form Kartı */}
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.16)] p-5 sm:p-7 space-y-5">
            {/* Önemli Kayıt Bilgilendirmesi */}
            <div className="bg-amber-50 border-2 border-amber-200/90 rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 text-amber-950">
              <ShieldAlert className="h-5 w-5 sm:h-6 sm:w-6 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-extrabold text-amber-900 text-sm flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" /> Önemli Kayıt Uyarısı
                </p>
                {requireApproval && (
                  <p className="leading-relaxed text-amber-900/90">
                    • Yeni hesaplar <strong className="font-extrabold">öğretmen onayına düşer</strong>. Öğretmeniniz onaylayana kadar giriş yapılamaz.
                  </p>
                )}
                <p className="leading-relaxed text-amber-900/90">
                  • Öğretmeninizin sizi tanıyabilmesi için{' '}
                  <strong className="font-extrabold">gerçek Ad ve Soyadınızı</strong> yazmanız zorunludur.
                </p>
                <p className="leading-relaxed text-rose-700 font-bold">
                  • Anlamsız, sahte veya takma isimlerle açılan hesaplar onaylanmaz.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {/* Ad Soyad */}
              <div className="space-y-1.5 group">
                <Label
                  htmlFor="display-name"
                  className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                >
                  Ad Soyad (Zorunlu)
                </Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                  <Input
                    id="display-name"
                    name="display-name"
                    placeholder="Örn: Ahmet Yılmaz"
                    required
                    className="pl-10 sm:pl-11 bg-slate-50/80 focus:bg-white border-2 border-slate-200 text-slate-900 placeholder:text-slate-400 h-12 rounded-2xl focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 transition-all text-sm sm:text-base font-medium"
                  />
                </div>
                <p className="text-[11px] text-slate-500 px-1 font-medium">
                  Gerçek ad ve soyadınızı yazın (en az iki kelime).
                </p>
              </div>

              {/* Kullanıcı Adı & E-posta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 group">
                  <Label
                    htmlFor="username"
                    className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                  >
                    Kullanıcı Adı
                  </Label>
                  <div className="relative">
                    <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                    <Input
                      id="username"
                      name="username"
                      placeholder="Örn: ahmet123"
                      autoCapitalize="none"
                      autoCorrect="off"
                      required
                      className="pl-10 sm:pl-11 bg-slate-50/80 focus:bg-white border-2 border-slate-200 text-slate-900 placeholder:text-slate-400 h-12 rounded-2xl focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 transition-all text-sm sm:text-base font-medium"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 px-1">
                    En az 3 karakter, boşluksuz ve Türkçe harfsiz.
                  </p>
                </div>

                <div className="space-y-1.5 group">
                  <Label
                    htmlFor="email"
                    className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                  >
                    E-posta
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="ornek@mail.com"
                      autoCapitalize="none"
                      autoCorrect="off"
                      required
                      className="pl-10 sm:pl-11 bg-slate-50/80 focus:bg-white border-2 border-slate-200 text-slate-900 placeholder:text-slate-400 h-12 rounded-2xl focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 transition-all text-sm sm:text-base font-medium"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 px-1">
                    Hesap ve şifre işlemleri için geçerli e-posta.
                  </p>
                </div>
              </div>

              {/* Şifre */}
              <div className="space-y-1.5 group">
                <Label
                  htmlFor="password"
                  className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                >
                  Şifre (En az 6 karakter)
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="En az 6 karakter"
                    required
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

              {/* Sınıf & Şube */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 items-start">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="class"
                    className="h-4 text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1 inline-flex items-center gap-1"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Sınıf</span>
                  </Label>
                  <Select
                    value={selectedClassId}
                    onValueChange={(value) => {
                      setSelectedClassId(value);
                      setSelectedBranch('');
                    }}
                  >
                    <SelectTrigger
                      id="class"
                      className="bg-slate-50/80 border-2 border-slate-200 text-slate-900 h-12 rounded-2xl focus:ring-emerald-500/20 focus:border-emerald-500 font-semibold"
                    >
                      <SelectValue placeholder="Seçiniz..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-2 border-slate-200 text-slate-900 rounded-2xl shadow-xl">
                      {classes &&
                        classes.map((c) => (
                          <SelectItem key={c.id} value={c.id} className="font-semibold">
                            {c.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="branch"
                    className="h-4 text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1 inline-flex items-center"
                  >
                    Şube
                  </Label>
                  <Select
                    value={selectedBranch}
                    onValueChange={setSelectedBranch}
                    disabled={
                      !selectedClass ||
                      !selectedClass.branches ||
                      selectedClass.branches.length === 0
                    }
                  >
                    <SelectTrigger
                      id="branch"
                      className="bg-slate-50/80 border-2 border-slate-200 text-slate-900 h-12 rounded-2xl focus:ring-emerald-500/20 focus:border-emerald-500 font-semibold disabled:opacity-50"
                    >
                      <SelectValue placeholder="Seçiniz..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-2 border-slate-200 text-slate-900 rounded-2xl shadow-xl">
                      {selectedClass?.branches?.map((b) => (
                        <SelectItem key={b} value={b} className="font-semibold">
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Okul Seçimi */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="school"
                  className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1 flex items-center gap-1"
                >
                  <SchoolIcon className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Okul</span>
                </Label>
                <Select value={selectedSchoolId} onValueChange={setSelectedSchoolId}>
                  <SelectTrigger
                    id="school"
                    className="bg-slate-50/80 border-2 border-slate-200 text-slate-900 h-12 rounded-2xl focus:ring-emerald-500/20 focus:border-emerald-500 font-semibold"
                  >
                    <SelectValue placeholder="Okulunuzu seçin..." />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-2 border-slate-200 text-slate-900 rounded-2xl shadow-xl max-h-64">
                    {schools &&
                      schools.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="font-semibold">
                          {s.name}
                        </SelectItem>
                      ))}
                    <SelectItem value="new" className="font-bold text-emerald-700">
                      <span className="flex items-center gap-2">
                        <PlusCircle className="h-4 w-4 text-emerald-600" />
                        Diğer (Yeni Okul Ekle)
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {selectedSchoolId === 'new' && (
                <div className="space-y-1.5 animate-in slide-in-from-top-2">
                  <Label
                    htmlFor="new-school-name"
                    className="text-xs font-extrabold text-slate-700 uppercase tracking-wider ml-1"
                  >
                    Yeni Okul Adı
                  </Label>
                  <Input
                    id="new-school-name"
                    name="new-school-name"
                    value={newSchoolName}
                    onChange={(e) => setNewSchoolName(e.target.value)}
                    placeholder="Örn: Yunus Emre Ortaokulu"
                    className="bg-slate-50/80 focus:bg-white border-2 border-slate-200 text-slate-900 h-12 rounded-2xl focus-visible:ring-emerald-500/20 focus-visible:border-emerald-500 font-medium"
                  />
                  <p className="text-[11px] text-slate-500 px-1">
                    Lütfen okul adının her kelimesinin baş harfini büyük yazın.
                  </p>
                </div>
              )}

              {/* Kayıt Ol Butonu */}
              <Button
                type="submit"
                disabled={isSubmitting || settingsLoading}
                className="w-full h-12 bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-white font-extrabold text-base sm:text-lg rounded-2xl shadow-md shadow-emerald-600/20 border-2 border-emerald-600 border-b-[4px] border-b-emerald-800 active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer mt-2"
              >
                {isSubmitting || settingsLoading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Kaydediliyor...
                  </>
                ) : (
                  <>
                    <UserPlus className="mr-2 h-5 w-5" /> Kayıt Ol
                  </>
                )}
              </Button>
            </form>

            {/* Alt Bağlantılar */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-xl transition-colors w-full sm:w-auto justify-center whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>Zaten hesabım var, Giriş Yap</span>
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

          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 text-center">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>MEB Müfredatına Tam Uyumlu · 5–8. Sınıf &amp; Elifba</span>
          </div>
        </div>
      </main>
    </div>
  );
}
