'use server';

import type { SchoolClass, Course, Unit, Topic } from "@/lib/types";
import { sortCoursesByPriority } from "@/lib/course-order";
import { getContentTreeAction } from "@/app/teacher/smartboard/setup-actions";

export type EnrichedCourse = Course & { units: (Unit & { topics: Topic[] })[] };
export type EnrichedClass = SchoolClass & { courses: EnrichedCourse[] };

export async function clearActivitiesManifestCache() {
    // Statik-first ağaç okuması mtime-cached olduğundan ek temizlik gerekmez.
}

/**
 * Etkinlikler sayfası için sınıf/ders/ünite/konu ağacını statik-first döner.
 * Senkronizasyon sağlıklıyken 0 Firestore okuması yapar.
 */
export async function getActivitiesPageData(): Promise<EnrichedClass[]> {
    try {
        const { classes, courses } = await getContentTreeAction('activity-counts.json');
        const classList = (classes || []) as any[];
        const courseList = (courses || []) as any[];

        const enrichedClasses: EnrichedClass[] = classList.map((c: any) => {
            const grade = String(c.name || c.grade || '').replace(/[^0-9]/g, '') || String(c.grade || c.name || '');
            const className = String(c.name || '').includes('Sınıf') ? String(c.name) : `${String(c.name || '').trim()}. Sınıf`;
            const classCourses = courseList
                .filter((course: any) => !course.classId || course.classId === c.id)
                .map((course: any) => ({
                    ...course,
                    classId: c.id,
                    className,
                    isTeacherOnly: Boolean(course.isTeacherOnly),
                    units: (course.units || []).map((u: any) => ({
                        ...u,
                        courseId: course.id,
                        topics: (u.topics || []).map((t: any) => ({
                            ...t,
                            unitId: u.id,
                        })),
                    })),
                }));
            return {
                ...c,
                id: c.id,
                name: className,
                grade,
                branches: Array.isArray(c.branches) && c.branches.length > 0 ? c.branches : ['A', 'B', 'C', 'D'],
                createdAt: c.createdAt || new Date().toISOString(),
                courses: sortCoursesByPriority(classCourses) as EnrichedCourse[],
            } as unknown as EnrichedClass;
        });

        return JSON.parse(JSON.stringify(enrichedClasses));
    } catch (error) {
        console.error("Error fetching activities page data: ", error);
        return [];
    }
}
