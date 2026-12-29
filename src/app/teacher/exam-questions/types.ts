import type { Assignment, SchoolClass, UserProfile } from '@/lib/types';

export type DenemeTab = 'pool' | 'create' | 'exams';

export type CenterCourse = {
    id: string;
    title: string;
    classId: string;
    className: string;
};

export type SkillPoolStats = {
    total: number;
    difficultyCounts: Record<string, number>;
    skillAreas: string[];
    classCounts: Record<string, number>;
    courseCounts: Record<string, number>;
};

export type DenemeCenterData = {
    classes: SchoolClass[];
    courses: CenterCourse[];
    students: UserProfile[];
    exams: Assignment[];
    stats: SkillPoolStats;
};

export const SKILL_AREA_SUGGESTIONS = [
    'Okuma-Anlama',
    'Görsel Yorumlama',
    'Tablo-Grafik Yorumlama',
    'Akıl Yürütme',
    'Problem Çözme',
    'Muhakeme',
    'Çıkarım Yapma',
    'Yorumlama',
    'Genel',
];

export const STIMULUS_TYPE_OPTIONS = ['Metin', 'Görsel', 'Tablo', 'Grafik', 'Senaryo', 'Diğer'];
