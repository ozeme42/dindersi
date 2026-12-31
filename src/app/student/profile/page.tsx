'use client';

import { useState, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/auth-context';
import { auth } from '@/lib/firebase';
import type { UserProfile, SchoolClass, School } from '@/lib/types';
import { getProfileFormOptionsAction, saveStudentProfileAction } from './actions';
import { getCachedData, setCachedData } from '@/lib/lesson-cache';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, ArrowLeft, Mail, GraduationCap,
  Edit, KeySquare, LogOut, Save, Shield, Star,
  Lock, ShieldCheck, School as SchoolIcon, PlusCircle, AtSign
} from 'lucide-react';
import { UserAvatar } from '@/components/user-avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { updateUserPassword } from '@/ai/flows/update-user-password-flow';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';

// --- Edit Profile Form Component ---
function EditProfileForm({ user, classes, schools, onSave, onCancel, isSaving }: {
    user: UserProfile,
    classes: SchoolClass[],
    schools: School[],
    onSave: (data: any) => void,
    onCancel: () => void,
    isSaving: boolean
}) {
    const [displayName, setDisplayName] = useState(user.displayName || '');
    const [selectedClassId, setSelectedClassId] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('');
    const [selectedSchoolId, setSelectedSchoolId] = useState('');
    const [newSchoolName, setNewSchoolName] = useState('');

    useEffect(() => {
        if (user.class) {
            const parts = user.class.split(' - ');
            const className = parts[0]?.trim() || '';
            const branchName = parts[1]?.trim() || '';
            const gradeMatch = user.class.match(/\d+/)?.[0];
            const userClass = classes.find(c => c.name === className || (gradeMatch && c.name === gradeMatch) || (gradeMatch && c.name.includes(gradeMatch)));
            if (userClass) {
                setSelectedClassId(userClass.id);
                setSelectedBranch(branchName);
            }
        }
        if (user.schoolName) {
            const userSchool = schools.find(s => s.name === user.schoolName);
            setSelectedSchoolId(userSchool?.id || '');
        }
    }, [user, classes, schools]);

    const handleSave = () => {
        const selectedClass = classes.find(c => c.id === selectedClassId);
        const newClassString = selectedClass ? `${selectedClass.name} - ${selectedBranch}` : user.class;

        let newSchoolString = user.schoolName;
        if (selectedSchoolId === 'new') {
            newSchoolString = newSchoolName.trim();
        } else {
            const selectedSchool = schools.find(s => s.id === selectedSchoolId);
            if (selectedSchool) newSchoolString = selectedSchool.name;
        }

        if (displayName === user.displayName && newClassString === user.class && newSchoolString === user.schoolName) {
            onCancel();
            return;
        }

        onSave({ displayName, class: newClassString, schoolName: newSchoolString });
    };

    const selectedClassData = classes.find(c => c.id === selectedClassId);

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300 p-4 bg-slate-50 rounded-2xl border-2 border-slate-200/80 text-left">
            <div className="space-y-1.5">
                <Label htmlFor="displayName" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Ad Soyad</Label>
                <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Ad Soyad Giriniz" className="bg-white border-2 border-slate-200 text-slate-900 h-11 focus-visible:border-sky-400 rounded-xl font-semibold"/>
            </div>

             <div className="space-y-1.5">
                <Label htmlFor="school" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Okul</Label>
                <Select value={selectedSchoolId} onValueChange={setSelectedSchoolId}>
                    <SelectTrigger id="school" className="bg-white border-2 border-slate-200 text-slate-900 h-11 rounded-xl font-semibold"><SelectValue placeholder="Okulunuzu seçin..." /></SelectTrigger>
                    <SelectContent className="bg-white border-slate-200 text-slate-900">
                        {schools.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        <SelectItem value="new"><span className="flex items-center gap-2 font-bold text-sky-600"><PlusCircle className="h-4 w-4"/>Diğer (Yeni Okul Ekle)</span></SelectItem>
                    </SelectContent>
                </Select>
             </div>

            {selectedSchoolId === 'new' && (
                <div className="space-y-1.5 animate-in slide-in-from-top-2">
                    <Label htmlFor="new-school-name" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Yeni Okul Adı</Label>
                    <Input id="new-school-name" value={newSchoolName} onChange={e => setNewSchoolName(e.target.value)} placeholder="Okulun tam adını girin" className="bg-white border-2 border-slate-200 text-slate-900 h-11 rounded-xl font-semibold"/>
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                    <Label htmlFor="class" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Sınıf</Label>
                    <Select value={selectedClassId} onValueChange={(value) => { setSelectedClassId(value); setSelectedBranch(''); }}>
                        <SelectTrigger id="class" className="bg-white border-2 border-slate-200 text-slate-900 h-11 rounded-xl font-semibold"><SelectValue placeholder="Seçiniz" /></SelectTrigger>
                        <SelectContent className="bg-white border-slate-200 text-slate-900">
                            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="branch" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Şube</Label>
                    <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={!selectedClassData || selectedClassData.branches?.length === 0}>
                        <SelectTrigger id="branch" className="bg-white border-2 border-slate-200 text-slate-900 h-11 rounded-xl font-semibold"><SelectValue placeholder="Seçiniz" /></SelectTrigger>
                        <SelectContent className="bg-white border-slate-200 text-slate-900">
                            {selectedClassData?.branches?.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80 mt-2">
                <Button variant="ghost" onClick={onCancel} disabled={isSaving} className="text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl font-bold">İptal</Button>
                <Button onClick={handleSave} disabled={isSaving || !displayName || (!selectedSchoolId && !newSchoolName) || !selectedClassId || !selectedBranch} className="bg-gradient-to-r from-sky-500 to-indigo-600 border-b-[3px] border-b-indigo-800 hover:brightness-105 text-white rounded-xl font-extrabold shadow-sm">
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                    <Save className="mr-2 h-4 w-4"/> Kaydet
                </Button>
            </div>
        </div>
    );
}

// --- Password Change Dialog ---
function PasswordChangeDialog({ user, onPasswordChanged }: { user: UserProfile, onPasswordChanged: () => void }) {
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);

    const handlePasswordChange = async () => {
        if (newPassword !== confirmPassword) {
            setError("Şifreler uyuşmuyor.");
            return;
        }
        if (newPassword.length < 6) {
            setError("Şifre en az 6 karakter olmalıdır.");
            return;
        }
        setError(null);
        setIsSaving(true);
        try {
            const result = await updateUserPassword({ uid: user.uid, password: newPassword });
            if (result.success) {
                toast({ title: "Başarılı", description: "Şifreniz başarıyla güncellendi. Lütfen tekrar giriş yapın." });
                setNewPassword('');
                setConfirmPassword('');
                setIsOpen(false);
                onPasswordChanged();
            } else {
                setError(result.error || "Bir hata oluştu.");
            }
        } catch (e: any) {
            setError(e.message || "Beklenmedik bir hata oluştu.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                 <Button variant="outline" className="w-full justify-start h-12 bg-slate-50 border-2 border-slate-200 border-b-[3px] border-b-slate-300 hover:bg-indigo-50/60 hover:border-indigo-300 text-slate-800 rounded-2xl font-bold transition-all group">
                    <KeySquare className="mr-3 h-5 w-5 text-indigo-500"/>
                    Şifre Değiştir
                </Button>
            </DialogTrigger>
            <DialogContent className="bg-white border-2 border-slate-200 text-slate-900 sm:max-w-md rounded-3xl">
                <DialogHeader>
                    <DialogTitle className="font-headline font-black text-slate-900">Şifre Değiştir</DialogTitle>
                    <DialogDescription className="text-slate-500 font-medium">Yeni bir şifre belirleyin. Güvenliğiniz için bu işlem sonrası oturumunuz kapatılacaktır.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-3">
                    <div className="space-y-1.5">
                        <Label htmlFor="new-password" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Yeni Şifre</Label>
                        <Input id="new-password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="bg-slate-50 border-2 border-slate-200 text-slate-900 rounded-xl" />
                    </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="confirm-password" className="text-slate-700 font-bold text-xs uppercase tracking-wider">Yeni Şifre (Tekrar)</Label>
                        <Input id="confirm-password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="bg-slate-50 border-2 border-slate-200 text-slate-900 rounded-xl" />
                    </div>
                    {error && <p className="text-sm text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200 font-semibold">{error}</p>}
                </div>
                 <DialogFooter>
                    <DialogClose asChild><Button type="button" variant="ghost" className="text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl font-bold">İptal</Button></DialogClose>
                    <Button onClick={handlePasswordChange} disabled={isSaving} className="bg-gradient-to-r from-indigo-500 to-violet-600 border-b-[3px] border-b-indigo-800 text-white rounded-xl font-extrabold">
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                        Güncelle
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

function ProfilePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    // Sınıf/okul listeleri yalnızca düzenleme moduna girildiğinde ve önbellekte
    // yoksa yüklenir; sayfa açılışında gereksiz koleksiyon okuması yapılmaz.
    if (!isEditMode || !user?.uid) return;
    if (classes.length > 0 || schools.length > 0) return;

    let cancelled = false;
    async function fetchData() {
        const cacheKey = 'profile_form_options_v1';
        try {
            const cached = getCachedData<{ classes: SchoolClass[]; schools: School[] }>(cacheKey);
            if (cached && Array.isArray(cached.classes) && Array.isArray(cached.schools)) {
                if (!cancelled) {
                    setClasses(cached.classes);
                    setSchools(cached.schools);
                }
                return;
            }

            const options = await getProfileFormOptionsAction();
            if (cancelled) return;
            setClasses(options.classes || []);
            setSchools(options.schools || []);
            setCachedData(cacheKey, options, 24 * 60 * 60 * 1000);
        } catch (error) {
            console.error("Error fetching data: ", error);
        }
    }

    void fetchData();
    return () => { cancelled = true; };
  }, [isEditMode, user?.uid, classes.length, schools.length]);

  const handleSaveProfile = async (data: { displayName: string, class: string, schoolName: string }) => {
    if (!user) return;
    setIsSaving(true);
    try {
        const result = await saveStudentProfileAction({
            userId: user.uid,
            displayName: data.displayName,
            className: data.class,
            schoolName: data.schoolName,
        });
        if (!result.success) {
            throw new Error(result.error || 'Profil güncellenemedi.');
        }

        toast({ title: "Başarılı", description: "Profil bilgileriniz güncellendi." });
        setIsEditMode(false);
    } catch (error) {
        console.error("Error updating profile: ", error);
        toast({ title: "Hata", description: "Profil güncellenirken bir sorun oluştu.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
        await signOut(auth);
        toast({ title: "Başarılı", description: "Oturumunuz güvenli bir şekilde kapatıldı." });
        router.push('/login');
    } catch (error) {
        console.error("Logout error:", error);
        toast({ title: "Hata", description: "Çıkış yapılırken bir hata oluştu.", variant: "destructive" });
        setIsLoggingOut(false);
    }
  };

  if (loading) {
    return <div className="flex h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500" /></div>;
  }

  if (!user) {
    return (
        <div className="flex h-[100dvh] items-center justify-center flex-col gap-4 bg-[#f2f7ff] text-slate-900">
            <p className="text-slate-600 font-semibold">Lütfen giriş yapın.</p>
            <Link href="/login"><Button className="bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-bold">Giriş Yap</Button></Link>
        </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#eff6ff] via-[#f7faff] to-[#eef2ff] pb-28 md:pb-12 text-slate-900 relative overflow-x-hidden font-sans">
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div className="absolute -top-32 left-1/4 w-[460px] h-[340px] bg-sky-200/40 rounded-full blur-[110px]" />
            <div className="absolute bottom-0 right-1/4 w-[400px] h-[320px] bg-indigo-200/35 rounded-full blur-[100px]" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-3.5 sm:px-6 md:px-8 pt-4 sm:pt-6 space-y-6">
            {/* Header Area */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                 <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Button variant="outline" size="icon" asChild className="bg-white border-2 border-slate-200 border-b-[3px] border-b-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-xl shrink-0">
                         <Link href="/student"><ArrowLeft className="h-5 w-5"/></Link>
                    </Button>
                    <div className="min-w-0">
                        <h1 className="text-2xl sm:text-3xl font-headline font-black tracking-tight text-slate-900">Profilim</h1>
                        <p className="text-slate-500 text-xs sm:text-sm font-semibold">Hesap bilgilerin, okul tanımlamaların ve güvenlik ayarların.</p>
                    </div>
                 </div>

                 <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="destructive" className="bg-rose-500 hover:bg-rose-600 border-b-[3px] border-b-rose-700 text-white font-extrabold h-10 px-3.5 sm:px-5 shadow-sm rounded-xl flex items-center gap-2" disabled={isLoggingOut}>
                                {isLoggingOut ? <Loader2 className="h-4 w-4 animate-spin"/> : <LogOut className="h-4 w-4"/>}
                                <span className="hidden sm:inline">Çıkış Yap</span>
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-white border-2 border-slate-200 text-slate-900 rounded-3xl">
                            <AlertDialogHeader>
                                <AlertDialogTitle className="font-headline font-black">Çıkış Yapılıyor</AlertDialogTitle>
                                <AlertDialogDescription className="text-slate-500 font-medium">
                                    Oturumunuzu kapatmak istediğinize emin misiniz?
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel className="bg-white border-2 border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-bold">İptal</AlertDialogCancel>
                                <AlertDialogAction onClick={handleLogout} className="bg-rose-500 hover:bg-rose-600 text-white border-none rounded-xl font-extrabold">Evet, Çıkış Yap</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                 </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
                  {/* Sol Kolon: Ana Profil Kartı */}
                  <Card className="lg:col-span-7 overflow-visible bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 shadow-sm rounded-3xl relative mt-14 sm:mt-16 group hover:border-sky-300 transition-all duration-300">
                     {user?.equippedFrameUrl ? (
                         <div className="absolute -top-14 sm:-top-16 left-1/2 -translate-x-1/2 w-28 h-28 sm:w-32 sm:h-32 rounded-full shadow-lg z-20 group-hover:scale-105 transition-transform duration-300">
                              <UserAvatar user={user} frameSize="lg" className="w-full h-full text-3xl sm:text-4xl" />
                              <div className="absolute bottom-0 right-0 z-30 bg-white rounded-full p-1.5 sm:p-2 border-2 border-emerald-200 shadow-md">
                                 <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                              </div>
                         </div>
                     ) : (
                         <div className="absolute -top-14 sm:-top-16 left-1/2 -translate-x-1/2 w-28 h-28 sm:w-32 sm:h-32 rounded-full p-1 bg-gradient-to-br from-sky-400 via-indigo-500 to-emerald-400 shadow-lg z-20 group-hover:scale-105 transition-transform duration-300">
                              <div className="w-full h-full rounded-full bg-white p-1">
                                 <UserAvatar user={user} className="w-full h-full text-3xl sm:text-4xl rounded-full" />
                              </div>
                              <div className="absolute bottom-0 right-0 bg-white rounded-full p-1.5 sm:p-2 border-2 border-emerald-200 shadow-md">
                                 <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                              </div>
                         </div>
                     )}

                     <CardContent className="pt-20 pb-6 sm:pb-8 px-4 sm:px-6 flex flex-col items-center text-center">
                         <div className="w-full">
                             {isEditMode ? (
                                 <EditProfileForm
                                     user={user as UserProfile}
                                     classes={classes}
                                     schools={schools}
                                     onSave={handleSaveProfile}
                                     onCancel={() => setIsEditMode(false)}
                                     isSaving={isSaving}
                                 />
                             ) : (
                                 <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-500">
                                     <div className="min-w-0">
                                         <div className="flex items-center justify-center gap-2">
                                             <h2 className="text-2xl sm:text-3xl font-headline font-black text-slate-900 tracking-tight break-words min-w-0">{user.displayName}</h2>
                                             <Button variant="ghost" size="icon" className="h-9 w-9 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-xl transition-colors shrink-0" onClick={() => setIsEditMode(true)}>
                                                 <Edit className="h-4 w-4" />
                                             </Button>
                                         </div>
                                         {user.username && (
                                             <p className="text-xs sm:text-sm text-sky-600 flex items-center justify-center gap-1 mt-1 font-extrabold">
                                                 <AtSign className="h-3.5 w-3.5 shrink-0" />
                                                 <span>{user.username}</span>
                                             </p>
                                         )}
                                         <p className="text-xs sm:text-sm text-slate-500 flex items-center justify-center gap-1.5 mt-1 font-semibold break-all px-2">
                                             <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0"/> <span>{user.email}</span>
                                         </p>
                                     </div>

                                     <div className="flex flex-col gap-2 items-center justify-center w-full">
                                         <Badge variant="secondary" className="bg-sky-50 text-sky-800 border-2 border-sky-200 py-2 px-4 rounded-2xl text-xs sm:text-sm font-bold max-w-full h-auto whitespace-normal text-center break-words">
                                             <SchoolIcon className="h-4 w-4 mr-2 text-sky-500 shrink-0"/> <span>{user.schoolName || 'Okul Belirtilmemiş'}</span>
                                         </Badge>
                                         <Badge variant="secondary" className="bg-indigo-50 text-indigo-800 border-2 border-indigo-200 py-2 px-4 rounded-2xl text-xs sm:text-sm font-bold max-w-full h-auto whitespace-normal text-center break-words">
                                             <GraduationCap className="h-4 w-4 mr-2 text-indigo-500 shrink-0"/> <span>{user.class || 'Sınıf Belirtilmemiş'}</span>
                                          </Badge>
                                          <Badge variant="outline" className="border-2 border-amber-200 text-amber-800 bg-amber-50 py-2 px-4 rounded-2xl text-xs sm:text-sm font-black max-w-full">
                                             <Star className="h-4 w-4 mr-2 text-amber-500 fill-amber-400 shrink-0"/> {user.score?.toLocaleString() || 0} Puan
                                          </Badge>
                                     </div>
                                 </div>
                             )}
                         </div>
                     </CardContent>
                  </Card>

                  {/* Sağ Kolon: Hesap Durumu & Güvenlik */}
                  <div className="lg:col-span-5 space-y-5 lg:mt-16">
                      <Card className="bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl shadow-sm overflow-hidden">
                         <CardHeader className="pb-3 border-b border-slate-100">
                             <CardTitle className="text-base font-headline font-black text-slate-900 flex items-center gap-2">
                                 <Shield className="h-4 w-4 text-sky-500"/> Hesap Durumu
                             </CardTitle>
                         </CardHeader>
                         <CardContent className="pt-4 space-y-3">
                             {user.username && (
                                 <div className="flex items-center justify-between p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 gap-2">
                                     <span className="text-xs font-bold text-sky-800 shrink-0">Kullanıcı Adı</span>
                                     <span className="text-sm font-black text-sky-700 truncate">@{user.username}</span>
                                 </div>
                             )}
                             <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                                 <span className="text-xs font-bold text-slate-500">Üyelik Tipi</span>
                                 <Badge variant="secondary" className="bg-emerald-100 border border-emerald-200 text-emerald-800 font-extrabold uppercase text-[10px]">
                                     Öğrenci
                                 </Badge>
                             </div>
                             <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                                 <span className="text-xs font-bold text-amber-800">Toplam Puan</span>
                                 <span className="text-sm font-black text-amber-700 tabular-nums">{(user.score || 0).toLocaleString()} XP</span>
                             </div>
                         </CardContent>
                      </Card>

                      <Card className="bg-white border-2 border-slate-200/90 border-b-[5px] border-b-slate-300/80 rounded-3xl shadow-sm overflow-hidden">
                         <CardHeader className="pb-3 border-b border-slate-100">
                             <CardTitle className="text-base font-headline font-black text-slate-900 flex items-center gap-2">
                                 <Lock className="h-4 w-4 text-indigo-500"/> Güvenlik
                             </CardTitle>
                         </CardHeader>
                         <CardContent className="pt-4 space-y-3">
                             <PasswordChangeDialog user={user as UserProfile} onPasswordChanged={handleLogout} />
                         </CardContent>
                      </Card>
                  </div>
            </div>
        </div>
    </div>
  );
}

export default function ProfilePageSuspense() {
    return (
        <Suspense fallback={<div className="flex min-h-[100dvh] items-center justify-center bg-[#f2f7ff]"><Loader2 className="h-10 w-10 animate-spin text-sky-500"/></div>}>
            <ProfilePage/>
        </Suspense>
    )
}
