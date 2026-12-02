'use client';

import { useForm, useController, Controller } from 'react-hook-form';
import { useToast } from '@/hooks/use-toast';
import { saveGameSettings } from './actions';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import {
    Save,
    Loader2,
    ChevronDown,
    Settings,
    Sliders,
    Gamepad2,
    UserCog,
    Swords,
    MonitorPlay,
} from 'lucide-react';
import { DEFAULT_GAME_SETTINGS, QUESTION_TYPES, DIFFICULTY_LEVELS } from '@/lib/game-config';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuCheckboxItem,
    DropdownMenuTrigger,
    DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { TeacherShell } from '@/components/teacher-shell';

type SettingsFieldProps = {
    control: any;
    name: string;
    config: any;
    label: string;
    description?: string;
};

function SettingsField({ control, name, config, label, description }: SettingsFieldProps) {
    if (typeof config !== 'object' || config === null) return null;

    if ('min' in config && 'max' in config) {
        return (
            <Controller
                name={`${name}.default`}
                control={control}
                render={({ field }) => (
                    <div className="space-y-3 bg-slate-50/90 p-4 rounded-2xl border border-slate-200">
                        <Label htmlFor={name} className="text-slate-800 font-bold text-sm">
                            {label}
                        </Label>
                        <div className="flex items-center gap-4">
                            <Slider
                                id={name}
                                value={[field.value]}
                                onValueChange={(val) => field.onChange(val[0])}
                                min={config.min}
                                max={config.max}
                                step={config.step}
                                className="flex-1 cursor-pointer"
                            />
                            <Input
                                type="number"
                                value={field.value}
                                onChange={(e) => {
                                    const val = parseInt(e.target.value, 10);
                                    if (!isNaN(val)) {
                                        field.onChange(Math.max(config.min, Math.min(config.max, val)));
                                    }
                                }}
                                className="w-20 bg-white border-slate-200 text-slate-900 text-center font-mono font-bold h-9"
                            />
                        </div>
                        {description && <p className="text-xs text-slate-500">{description}</p>}
                    </div>
                )}
            />
        );
    }

    if ('default' in config && typeof config.default === 'boolean') {
        return (
            <Controller
                name={`${name}.default`}
                control={control}
                render={({ field }) => (
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                        <Label htmlFor={name} className="flex flex-col space-y-1 cursor-pointer pr-3">
                            <span className="text-slate-800 font-bold text-sm">{label}</span>
                            {description && (
                                <span className="font-normal leading-snug text-slate-500 text-xs">{description}</span>
                            )}
                        </Label>
                        <Switch id={name} checked={field.value} onCheckedChange={field.onChange} />
                    </div>
                )}
            />
        );
    }

    if ('default' in config && typeof config.default === 'number') {
        return (
            <Controller
                name={`${name}.default`}
                control={control}
                render={({ field }) => (
                    <div className="space-y-2 bg-slate-50/90 p-4 rounded-2xl border border-slate-200">
                        <Label htmlFor={name} className="text-slate-800 font-bold text-sm">
                            {label}
                        </Label>
                        <Input
                            id={name}
                            type="number"
                            step={config.step}
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value, 10) || 0)}
                            className="bg-white border-slate-200 text-slate-900 h-10 font-mono font-bold"
                        />
                        {description && <p className="text-xs text-slate-500">{description}</p>}
                    </div>
                )}
            />
        );
    }

    return null;
}

function MultiSelectSettings({
    control,
    name,
    label,
    description,
    options,
}: {
    control: any;
    name: string;
    label: string;
    description?: string;
    options: readonly { id: string; name: string }[];
}) {
    const { field } = useController({ name, control });
    const selectedLabels = options
        .filter((opt) => field.value?.includes(opt.id))
        .map((opt) => opt.name)
        .join(', ');

    return (
        <div className="space-y-2 bg-slate-50/90 p-4 rounded-2xl border border-slate-200">
            <Label className="text-slate-800 font-bold text-sm">{label}</Label>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="outline"
                        className="w-full justify-between font-semibold bg-white border-slate-200 text-slate-700 hover:bg-slate-50 h-10"
                    >
                        <span className="truncate pr-2">{selectedLabels || 'Seçim yapın...'}</span>
                        <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64 bg-white border-slate-200 text-slate-900">
                    <DropdownMenuLabel>{label}</DropdownMenuLabel>
                    {options.map((option) => (
                        <DropdownMenuCheckboxItem
                            key={option.id}
                            checked={field.value?.includes(option.id)}
                            onCheckedChange={(checked) => {
                                const currentValue = field.value || [];
                                const newValue = checked
                                    ? [...currentValue, option.id]
                                    : currentValue.filter((v: string) => v !== option.id);
                                field.onChange(newValue);
                            }}
                            onSelect={(e) => e.preventDefault()}
                            className="cursor-pointer"
                        >
                            {option.name}
                        </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
    );
}

function RadioGroupSettings({
    control,
    name,
    label,
    description,
    options,
}: {
    control: any;
    name: string;
    label: string;
    description?: string;
    options: readonly { id: string; name: string }[];
}) {
    return (
        <Controller
            name={`${name}.default`}
            control={control}
            render={({ field }) => (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                    <Label className="text-slate-800 font-bold text-sm">{label}</Label>
                    <RadioGroup value={field.value} onValueChange={field.onChange} className="flex flex-col gap-2 pt-1">
                        {options.map((option) => (
                            <div
                                key={option.id}
                                className="flex items-center space-x-3 p-2 rounded-xl hover:bg-white transition-colors cursor-pointer"
                                onClick={() => field.onChange(option.id)}
                            >
                                <RadioGroupItem value={option.id} id={`${name}-${option.id}`} />
                                <Label htmlFor={`${name}-${option.id}`} className="font-semibold text-slate-700 cursor-pointer">
                                    {option.name}
                                </Label>
                            </div>
                        ))}
                    </RadioGroup>
                    {description && <p className="text-xs text-slate-500 pt-1">{description}</p>}
                </div>
            )}
        />
    );
}

function PointsPerTypeSettings({
    control,
    name,
    label,
    description,
}: {
    control: any;
    name: string;
    label: string;
    description?: string;
}) {
    return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <Label className="text-slate-800 font-bold text-sm">{label}</Label>
            {description && <p className="text-xs text-slate-500 -mt-1 mb-2">{description}</p>}
            <Accordion type="multiple" className="w-full space-y-2">
                {QUESTION_TYPES.map((type) => (
                    <AccordionItem
                        key={type.id}
                        value={type.id}
                        className="border border-slate-200 rounded-xl bg-white overflow-hidden"
                    >
                        <AccordionTrigger className="text-sm font-bold py-3 px-4 hover:no-underline text-slate-800">
                            {type.name}
                        </AccordionTrigger>
                        <AccordionContent className="p-4 bg-slate-50 border-t border-slate-100">
                            <div className="grid grid-cols-3 gap-3">
                                {DIFFICULTY_LEVELS.map((level) => (
                                    <Controller
                                        key={level}
                                        name={`${name}.${type.id}.${level}`}
                                        control={control}
                                        render={({ field }) => (
                                            <div className="space-y-1.5">
                                                <Label
                                                    htmlFor={`${name}.${type.id}.${level}`}
                                                    className={cn(
                                                        'text-xs font-extrabold uppercase',
                                                        level === 'Kolay'
                                                            ? 'text-emerald-600'
                                                            : level === 'Orta'
                                                            ? 'text-amber-600'
                                                            : 'text-rose-600'
                                                    )}
                                                >
                                                    {level}
                                                </Label>
                                                <Input
                                                    id={`${name}.${type.id}.${level}`}
                                                    type="number"
                                                    {...field}
                                                    onChange={(e) => field.onChange(parseInt(e.target.value, 10) || 0)}
                                                    className="bg-white border-slate-200 text-slate-900 h-9 text-center font-mono font-bold"
                                                />
                                            </div>
                                        )}
                                    />
                                ))}
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                ))}
            </Accordion>
        </div>
    );
}

function QuestionTimerSettings({
    control,
    name,
    config,
    label,
    description,
}: {
    control: any;
    name: string;
    config: any;
    label: string;
    description?: string;
}) {
    const { field } = useController({
        name: `${name}.default`,
        control,
    });

    return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <div className="flex items-center justify-between">
                <Label htmlFor={`${name}-switch`} className="flex flex-col space-y-1 cursor-pointer pr-3">
                    <span className="text-slate-800 font-bold text-sm">{label}</span>
                    {description && <span className="font-normal leading-snug text-slate-500 text-xs">{description}</span>}
                </Label>
                <Switch
                    id={`${name}-switch`}
                    checked={field.value > 0}
                    onCheckedChange={(checked) => {
                        field.onChange(checked ? DEFAULT_GAME_SETTINGS.studentBireysel.questionTimer.default : 0);
                    }}
                />
            </div>
            {field.value > 0 && (
                <div className="pt-3 space-y-3 border-t border-slate-200 mt-2">
                    <Label htmlFor={`${name}-slider`} className="flex justify-between text-xs font-bold text-slate-600">
                        <span>Süre Ayarı</span>
                        <span className="text-sky-600 font-extrabold">{field.value} saniye</span>
                    </Label>
                    <div className="flex items-center gap-4">
                        <Slider
                            id={`${name}-slider`}
                            value={[field.value]}
                            max={config.max}
                            min={config.min === 0 ? 1 : config.min}
                            step={config.step}
                            onValueChange={(val) => field.onChange(val[0])}
                            className="flex-1 cursor-pointer"
                        />
                        <Input
                            type="number"
                            value={field.value}
                            onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                if (!isNaN(val)) {
                                    field.onChange(Math.max(config.min === 0 ? 1 : config.min, Math.min(config.max, val)));
                                }
                            }}
                            className="w-20 bg-white border-slate-200 text-slate-900 text-center font-mono font-bold h-9"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

function FinishScoreSettings({
    control,
    name,
    config,
    label,
    description,
}: {
    control: any;
    name: string;
    config: any;
    label: string;
    description?: string;
}) {
    const { field } = useController({
        name: `${name}.default`,
        control,
    });

    return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <div className="flex items-center justify-between">
                <Label htmlFor={`${name}-switch`} className="flex flex-col space-y-1 cursor-pointer pr-3">
                    <span className="text-slate-800 font-bold text-sm">{label}</span>
                    {description && <span className="font-normal leading-snug text-slate-500 text-xs">{description}</span>}
                </Label>
                <Switch
                    id={`${name}-switch`}
                    checked={field.value > 0}
                    onCheckedChange={(checked) => {
                        field.onChange(checked ? config.default : 0);
                    }}
                />
            </div>
            {field.value > 0 && (
                <div className="pt-3 space-y-2 border-t border-slate-200 mt-2">
                    <Label htmlFor={`${name}-input`} className="text-xs font-bold text-slate-600 block">
                        Hedef Puan
                    </Label>
                    <div className="relative">
                        <Input
                            id={`${name}-input`}
                            type="number"
                            value={field.value}
                            step={config.step}
                            onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                if (!isNaN(val)) {
                                    field.onChange(Math.max(config.step || 10, val));
                                }
                            }}
                            className="w-full bg-white border-slate-200 pl-4 h-10 font-mono text-base font-black text-sky-700"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">
                            PUAN
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export function GameSettingsClientPage({ initialSettings }: { initialSettings: typeof DEFAULT_GAME_SETTINGS }) {
    const { toast } = useToast();
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm({
        defaultValues: initialSettings,
    });

    const onSubmit = async (data: typeof DEFAULT_GAME_SETTINGS) => {
        const result = await saveGameSettings(data);
        if (result.success) {
            toast({ title: 'Başarılı', description: 'Oyun ayarları kaydedildi.' });
        } else {
            toast({ title: 'Hata', description: result.error, variant: 'destructive' });
        }
    };

    const settingsMap = [
        {
            key: 'studentSoruCoz',
            title: 'Soru Çözme Alıştırması',
            description: 'Öğrencilerin bağımsız olarak soru çözdüğü alıştırma modunun ayarları.',
            icon: <Gamepad2 className="h-5 w-5 text-emerald-600" />,
        },
        {
            key: 'studentBireysel',
            title: 'Bireysel Yarışma (Öğrenci)',
            description: 'Öğrencilerin misafirlerle yarıştığı mod.',
            icon: <UserCog className="h-5 w-5 text-sky-600" />,
        },
        {
            key: 'studentTakim',
            title: 'Takım Yarışması (Öğrenci)',
            description: 'Öğrencilerin misafir takımlarıyla yarıştığı mod.',
            icon: <Sliders className="h-5 w-5 text-cyan-600" />,
        },
        {
            key: 'studentDuello',
            title: 'Düello (Öğrenci)',
            description: 'Öğrencilerin misafirlerle 1v1 yarıştığı mod.',
            icon: <Swords className="h-5 w-5 text-rose-600" />,
        },
        {
            key: 'teacherBireysel',
            title: 'Bireysel Yarışma (Akıllı Tahta)',
            description: 'Öğretmenin sınıfla bireysel olarak yürüttüğü yarışma.',
            icon: <MonitorPlay className="h-5 w-5 text-indigo-600" />,
        },
        {
            key: 'teacherTakim',
            title: 'Takım Yarışması (Akıllı Tahta)',
            description: 'Öğretmenin sınıfla takım olarak yürüttüğü yarışma.',
            icon: <MonitorPlay className="h-5 w-5 text-pink-600" />,
        },
        {
            key: 'teacherDuello',
            title: 'Düello (Akıllı Tahta)',
            description: 'Öğretmenin iki öğrenciyi yarıştırdığı mod.',
            icon: <MonitorPlay className="h-5 w-5 text-orange-600" />,
        },
    ] as const;

    const keyToLabelMap: { [key: string]: string } = {
        questionCount: 'Soru Sayısı',
        finishScore: 'Bitiş Skoru',
        streakBonus: 'Seri Bonusu',
        questionTimer: 'Soru Zamanlayıcısı',
        difficulty: 'Zorluk Seviyeleri',
        questionTypes: 'Soru Tipleri',
        points: 'Puan Değerleri',
        penalty: 'Ceza Puanları',
        displayModes: 'Soru Sunum Modu',
        pullStrength: 'Çekme Gücü (Düello)',
    };

    const keyToDescriptionMap: { [key: string]: string } = {
        questionCount: 'Yarışmada/alıştırmada kullanılacak toplam soru sayısı.',
        finishScore: 'Yarışmayı kazanmak için ulaşılması gereken puan. 0 değeri hedef puanı kapatır.',
        streakBonus: 'Art arda doğru cevaplar için bonus puan.',
        questionTimer: 'Her bir soru için yanıtlama süresi (saniye). 0 değeri süreyi kapatır.',
        points: 'Doğru cevaplar için soru tipi ve zorluk seviyesine göre verilecek puanlar.',
        penalty: 'Yanlış cevapta düşülecek ceza puanları.',
        displayModes: 'Soruların öğrenciye nasıl sunulacağını seçin.',
        difficulty: 'Kullanılacak soruların zorluk seviyelerini seçin.',
        questionTypes: 'Kullanılacak soru tiplerini seçin.',
        pullStrength: 'Düello modunda doğru cevapta halat çekme gücü.',
    };

    const renderFieldComponent = (settingKey: (typeof settingsMap)[number]['key'], field: string) => {
        const config =
            DEFAULT_GAME_SETTINGS[settingKey][
                field as keyof (typeof DEFAULT_GAME_SETTINGS)[typeof settingKey]
            ];
        if (!config || typeof config !== 'object') return null;

        const label = keyToLabelMap[field] || field;
        const description = keyToDescriptionMap[field];
        const name = `${settingKey}.${field}`;

        if (field === 'finishScore') {
            return (
                <FinishScoreSettings
                    key={field}
                    control={control}
                    name={name}
                    config={config}
                    label={label}
                    description={description}
                />
            );
        }
        if (field === 'questionTimer') {
            return (
                <QuestionTimerSettings
                    key={field}
                    control={control}
                    name={name}
                    config={config}
                    label={label}
                    description={description}
                />
            );
        }
        if (field === 'difficulty') {
            return (
                <MultiSelectSettings
                    key={field}
                    control={control}
                    name={`${name}.default`}
                    label={label}
                    description={description}
                    options={DIFFICULTY_LEVELS.map((d) => ({ id: d, name: d }))}
                />
            );
        }
        if (field === 'questionTypes') {
            return (
                <MultiSelectSettings
                    key={field}
                    control={control}
                    name={`${name}.default`}
                    label={label}
                    description={description}
                    options={QUESTION_TYPES}
                />
            );
        }
        if (field === 'points' || field === 'penalty') {
            return (
                <PointsPerTypeSettings
                    key={field}
                    control={control}
                    name={name}
                    label={label}
                    description={description}
                />
            );
        }
        if (field === 'displayModes') {
            const displayModeOptions = Object.values(config).filter(
                (v): v is { id: string; name: string } =>
                    typeof v === 'object' && v !== null && 'id' in v && 'name' in v
            );
            return (
                <RadioGroupSettings
                    key={field}
                    control={control}
                    name={name}
                    label={label}
                    description={description}
                    options={displayModeOptions}
                />
            );
        }
        if (field === 'pullStrength') {
            return (
                <div key={field} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                    <Label className="text-slate-800 font-bold text-sm">{label}</Label>
                    {description && <p className="text-xs text-slate-500 -mt-1 mb-2">{description}</p>}
                    <div className="grid grid-cols-3 gap-3">
                        {DIFFICULTY_LEVELS.map((level) => (
                            <Controller
                                key={level}
                                name={`${name}.${level}` as any}
                                control={control}
                                render={({ field: controllerField }) => (
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor={`${name}.${level}`}
                                            className="text-xs font-extrabold text-slate-600 uppercase"
                                        >
                                            {level}
                                        </Label>
                                        <Input
                                            id={`${name}.${level}`}
                                            type="number"
                                            name={controllerField.name}
                                            onBlur={controllerField.onBlur}
                                            ref={controllerField.ref}
                                            value={
                                                typeof controllerField.value === 'number' ||
                                                typeof controllerField.value === 'string'
                                                    ? controllerField.value
                                                    : ''
                                            }
                                            onChange={(e) =>
                                                controllerField.onChange(parseInt(e.target.value, 10) || 0)
                                            }
                                            className="bg-white border-slate-200 text-slate-900 h-9 text-center font-mono font-bold"
                                        />
                                    </div>
                                )}
                            />
                        ))}
                    </div>
                </div>
            );
        }

        return <SettingsField key={field} control={control} name={name} config={config} label={label} description={description} />;
    };

    return (
        <TeacherShell
            title="Oyun & Süre Ayarları"
            subtitle="Yarışma ve alıştırma modlarının varsayılan kurallarını yönetin"
            badge="Yapılandırma"
            icon={<Settings className="h-5 w-5" />}
        >
            <form onSubmit={handleSubmit(onSubmit)} className="pb-24">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                    {/* Öğrenci Yarışmaları */}
                    <div className="space-y-4">
                        <h2 className="text-sm font-black text-emerald-700 uppercase tracking-wider flex items-center gap-2 px-1">
                            <Gamepad2 className="h-4 w-4" /> Öğrenci Yarışmaları
                        </h2>
                        <Accordion type="multiple" className="w-full space-y-3">
                            {settingsMap
                                .filter((s) => s.key.startsWith('student'))
                                .map((setting) => (
                                    <AccordionItem value={setting.key} key={setting.key} className="border-none">
                                        <Card className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 shadow-sm overflow-hidden">
                                            <AccordionTrigger className="px-5 py-4 text-left hover:no-underline w-full hover:bg-slate-50 transition-colors">
                                                <div className="flex items-center gap-3.5">
                                                    <div className="p-2.5 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
                                                        {setting.icon}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <CardTitle className="text-base font-extrabold text-slate-900">
                                                            {setting.title}
                                                        </CardTitle>
                                                        <CardDescription className="mt-0.5 text-slate-500 text-xs font-medium">
                                                            {setting.description}
                                                        </CardDescription>
                                                    </div>
                                                </div>
                                            </AccordionTrigger>
                                            <AccordionContent>
                                                <CardContent className="pt-4 pb-5 space-y-4 border-t border-slate-100">
                                                    {Object.keys(DEFAULT_GAME_SETTINGS[setting.key]).map((field) =>
                                                        renderFieldComponent(setting.key, field)
                                                    )}
                                                </CardContent>
                                            </AccordionContent>
                                        </Card>
                                    </AccordionItem>
                                ))}
                        </Accordion>
                    </div>

                    {/* Akıllı Tahta Yarışmaları */}
                    <div className="space-y-4">
                        <h2 className="text-sm font-black text-indigo-700 uppercase tracking-wider flex items-center gap-2 px-1">
                            <MonitorPlay className="h-4 w-4" /> Akıllı Tahta Yarışmaları
                        </h2>
                        <Accordion type="multiple" className="w-full space-y-3">
                            {settingsMap
                                .filter((s) => s.key.startsWith('teacher'))
                                .map((setting) => (
                                    <AccordionItem value={setting.key} key={setting.key} className="border-none">
                                        <Card className="bg-white rounded-3xl border-2 border-slate-200/90 border-b-[4px] border-b-slate-300/80 shadow-sm overflow-hidden">
                                            <AccordionTrigger className="px-5 py-4 text-left hover:no-underline w-full hover:bg-slate-50 transition-colors">
                                                <div className="flex items-center gap-3.5">
                                                    <div className="p-2.5 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
                                                        {setting.icon}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <CardTitle className="text-base font-extrabold text-slate-900">
                                                            {setting.title}
                                                        </CardTitle>
                                                        <CardDescription className="mt-0.5 text-slate-500 text-xs font-medium">
                                                            {setting.description}
                                                        </CardDescription>
                                                    </div>
                                                </div>
                                            </AccordionTrigger>
                                            <AccordionContent>
                                                <CardContent className="pt-4 pb-5 space-y-4 border-t border-slate-100">
                                                    {Object.keys(DEFAULT_GAME_SETTINGS[setting.key]).map((field) =>
                                                        renderFieldComponent(setting.key, field)
                                                    )}
                                                </CardContent>
                                            </AccordionContent>
                                        </Card>
                                    </AccordionItem>
                                ))}
                        </Accordion>
                    </div>
                </div>

                <div className="fixed bottom-0 left-0 right-0 p-3.5 bg-white/90 backdrop-blur-md border-t border-slate-200 flex justify-center items-center z-50">
                    <Button
                        type="submit"
                        size="lg"
                        disabled={isSubmitting}
                        className="bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-black px-10 h-12 rounded-2xl border-2 border-sky-600 border-b-[4px] border-b-blue-800 shadow-sm text-sm sm:text-base transition-all cursor-pointer active:translate-y-[1px]"
                    >
                        {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
                        Tüm Ayarları Kaydet
                    </Button>
                </div>
            </form>
        </TeacherShell>
    );
}
