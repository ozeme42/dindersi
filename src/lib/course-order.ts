export function normalizeTurkishCourseText(value: string = ''): string {
  return value
    .toLocaleLowerCase('tr')
    .replace(/['’`´]/g, '')
    .trim();
}

/**
 * Ders sıralama önceliği (her zaman sabit):
 * 0: Din Kültürü ve Ahlak Bilgisi (DKAB)
 * 1: Siyer / Peygamberimizin Hayatı
 * 2: Temel Dini Bilgiler
 * 3: Kur'an-ı Kerim (Kuran)
 * 4: Diğer dersler
 */
export function getCourseSortPriority(title: string = ''): number {
  const norm = normalizeTurkishCourseText(title);
  if (
    norm.includes('din kültürü') ||
    norm.includes('dkab') ||
    norm === 'din' ||
    norm.startsWith('din ')
  ) {
    return 0;
  }
  if (
    norm.includes('siyer') ||
    norm.includes('peygamber')
  ) {
    return 1;
  }
  if (norm.includes('temel dini')) {
    return 2;
  }
  if (norm.includes('kuran')) {
    return 3;
  }
  return 4;
}

export function getCourseDisplayInfo(name: string = ''): { full: string; short: string } {
  if (!name) return { full: '', short: '' };
  const priority = getCourseSortPriority(name);

  if (priority === 0) {
    return { full: 'Din Kültürü ve Ahlak Bilgisi', short: 'Din Kültürü' };
  }
  if (priority === 1) {
    return { full: 'Peygamberimizin Hayatı', short: 'Siyer' };
  }
  if (priority === 3) {
    return { full: "Kur'an-ı Kerim", short: "Kur'an-ı Kerim" };
  }
  return { full: name, short: name };
}

export function compareCoursesByPriority<T extends { title?: string; name?: string; className?: string }>(
  a: T,
  b: T
): number {
  const titleA = a.title || a.name || '';
  const titleB = b.title || b.name || '';
  const priorityDiff = getCourseSortPriority(titleA) - getCourseSortPriority(titleB);
  if (priorityDiff !== 0) return priorityDiff;

  const classA = a.className || '';
  const classB = b.className || '';
  if (classA && classB && classA !== classB) {
    return classA.localeCompare(classB, 'tr', { numeric: true });
  }

  return titleA.localeCompare(titleB, 'tr', { numeric: true });
}

export function sortCoursesByPriority<T extends { title?: string; name?: string; className?: string }>(
  courses: T[]
): T[] {
  return [...courses].sort(compareCoursesByPriority);
}
