import {
    DIYANET_ELIFBA_STAGES,
    ElifbaStage,
    getStageItemMeta,
    isDiyanetStageCompleted,
    mapLegacyStageIdToDiyanet
} from '@/lib/elifba-curriculum';
import {
    ELIFBA_UNITS,
    CUZ_LESSONS,
    type ElifbaUnitItem
} from '@/lib/elifba-data';
import type { QuranStudentProgress } from '@/app/teacher/quran-tracker/actions';

export interface WorksheetStudent {
    uid: string;
    displayName?: string;
    studentNo?: string;
    branch?: string;
}

export type WorksheetScope = 'blank' | 'single_student' | 'class_batch';
export type WorksheetPreset = 'reading' | 'homework' | 'quiz';
export type PrintColorMode = 'bw' | 'color';
export type PageOrientation = 'landscape' | 'portrait';
export type RepetitionCount = 0 | 3 | 5 | 7;
export type ColumnDensity = 'auto' | 3 | 4 | 5 | 6 | 7 | 8;
export type WorksheetItemFilter = 'all' | 'struggled';

export interface WorksheetBuildConfig {
    scope: WorksheetScope;
    mode: 'single' | 'multi';
    singleStepId: string;
    selectedStepIds: string[];
    selectedStudentUid: string;
    batchStudentUids: string[];
    matchStudentCurrentStep: boolean;
    itemFilter: WorksheetItemFilter;
    highlightStruggled: boolean;
    shuffleItems: boolean;
    preset: WorksheetPreset;
    printColorMode: PrintColorMode;
    orientation: PageOrientation;
    fitSinglePage: boolean;
    columnDensity: ColumnDensity;
    repetitionCount: RepetitionCount;
    showPronunciationHints: boolean;
    showPracticeLines: boolean;
    showRuleBox: boolean;
    showDuaText: boolean;
    showEvaluationRubric: boolean;
    showParentWeeklyTracker: boolean;
    pageBreakPerStep: boolean;
    schoolTitle: string;
    customNote: string;
    classNameLabel: string;
}

export interface RenderedWorksheetItem {
    index: number;
    img: string;
    arabic: string;
    name: string;
    reading?: string;
    status?: '+' | 'o' | '-';
}

export interface WorksheetPageModel {
    pageKey: string;
    stage: ElifbaStage;
    student: WorksheetStudent | null;
    items: RenderedWorksheetItem[];
    totalStageItems: number;
    isRemedialFiltered: boolean;
    ruleText: string;
    duaPronunciation?: string;
    duaMeaning?: string;
    isCuzStage: boolean;
    isDuaStage: boolean;
    colCount: number;
    progressStats?: {
        correct: number;
        help: number;
        wrong: number;
        score?: number;
    };
}

export function escapeHtml(str: string): string {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Resolves a stage definition from either Diyanet 30-step curriculum or standalone dua units.
 */
export function resolveStageById(stageId: string): ElifbaStage {
    const found = DIYANET_ELIFBA_STAGES.find(s => s.id === stageId);
    if (found) return found;

    const unit = ELIFBA_UNITS.find(u => u.id === stageId);
    if (unit) {
        return {
            id: unit.id,
            stepNumber: unit.number,
            section: 'section4',
            sectionTitle: unit.type === 'dua' ? 'Namaz Duaları' : 'Elifba Dersi',
            title: unit.title,
            shortTitle: unit.shortTitle,
            category: unit.category as ElifbaStage['category'],
            badgeColor: unit.badgeColor,
            description: unit.description,
            itemCount: unit.itemCount,
            imgExt: '',
            audioExt: '',
            folder: 'dosyalar',
            subFolder: '',
            items: unit.items.map(i => i.alt || String(i.index))
        };
    }

    return DIYANET_ELIFBA_STAGES[0];
}

/**
 * Finds the student's active (in_progress) or next uncompleted Diyanet step.
 */
export function getStudentActiveStageId(progress?: QuranStudentProgress): string {
    const stages = progress?.stages;
    if (!stages) return 'cuz1';

    const inProg = DIYANET_ELIFBA_STAGES.find(
        s => s.category !== 'quran' && !isDiyanetStageCompleted(stages, s.id) && stages[s.id]?.status === 'in_progress'
    );
    if (inProg) return inProg.id;

    const firstUncompleted = DIYANET_ELIFBA_STAGES.find(
        s => s.category !== 'quran' && !isDiyanetStageCompleted(stages, s.id)
    );
    if (firstUncompleted) return firstUncompleted.id;

    return 'cuz';
}

/**
 * Collects curriculum items for a given stage ID.
 */
export function getStageItemsRaw(stageId: string): (ElifbaUnitItem & { duaTitle?: string })[] {
    if (stageId === 'dualar') {
        const dualarUnits = ELIFBA_UNITS.filter(u => u.type === 'dua');
        return dualarUnits.flatMap(u =>
            u.items.map(i => ({
                ...i,
                duaTitle: u.shortTitle || u.title
            }))
        );
    }

    const unit = ELIFBA_UNITS.find(u => u.id === stageId) || CUZ_LESSONS.find(u => u.id === stageId);
    if (unit && unit.items && unit.items.length > 0) {
        return unit.items;
    }

    const stage = DIYANET_ELIFBA_STAGES.find(s => s.id === stageId);
    const count = stage?.itemCount || 28;
    return Array.from({ length: count }, (_, idx) => ({
        index: idx + 1,
        audio: `/elifba/dosyalar/${idx + 1}.mp3`,
        img: `/elifba/dosyalar/${idx + 1}.png`,
        alt: `Öğe ${idx + 1}`
    }));
}

/**
 * Deterministic Fisher-Yates shuffle seeded by stage + student key so live preview and print match cleanly.
 */
function seededShuffle<T>(arr: T[], seedStr: string): T[] {
    const copy = [...arr];
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) {
        seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * Builds an array of structured A4 worksheet page models shared by both Live A4 Preview and Print Engine.
 */
export function buildWorksheetPages(
    config: WorksheetBuildConfig,
    students: WorksheetStudent[],
    progressMap: Record<string, QuranStudentProgress> = {}
): WorksheetPageModel[] {
    const baseStages: ElifbaStage[] =
        config.mode === 'single'
            ? [resolveStageById(config.singleStepId)]
            : DIYANET_ELIFBA_STAGES.filter(s => config.selectedStepIds.includes(s.id));

    const targetStudents: (WorksheetStudent | null)[] =
        config.scope === 'blank'
            ? [null]
            : config.scope === 'single_student'
              ? [students.find(s => s.uid === config.selectedStudentUid) || null]
              : students.filter(s =>
                    config.batchStudentUids.length > 0 ? config.batchStudentUids.includes(s.uid) : true
                );

    if (targetStudents.length === 0) return [];

    const pages: WorksheetPageModel[] = [];

    for (const student of targetStudents) {
        const progress = student ? progressMap[student.uid] : undefined;

        const studentStages: ElifbaStage[] =
            student && config.scope === 'class_batch' && config.matchStudentCurrentStep
                ? [resolveStageById(getStudentActiveStageId(progress))]
                : baseStages;

        for (const stage of studentStages) {
            const rawItems = getStageItemsRaw(stage.id);
            const mappedStageId = mapLegacyStageIdToDiyanet(stage.id);
            const stageRecord = progress?.stages?.[stage.id] || progress?.stages?.[mappedStageId];
            const itemStatuses = stageRecord?.itemStatuses || {};

            let mappedItems: RenderedWorksheetItem[] = rawItems.map(item => {
                const meta = getStageItemMeta(stage.id, item.index);
                const statusVal = itemStatuses[item.index];
                return {
                    index: item.index,
                    img: item.img || '',
                    arabic: meta?.arabic || '',
                    name: meta?.name || item.alt || `Öğe #${item.index}`,
                    reading: meta?.reading || undefined,
                    status: statusVal === '+' || statusVal === 'o' || statusVal === '-' ? statusVal : undefined
                };
            });

            let correct = 0;
            let help = 0;
            let wrong = 0;
            Object.values(itemStatuses).forEach(v => {
                if (v === '+') correct++;
                else if (v === 'o') help++;
                else if (v === '-') wrong++;
            });

            let isRemedialFiltered = false;
            if (config.itemFilter === 'struggled' && student) {
                const struggledOnly = mappedItems.filter(it => it.status === '-' || it.status === 'o');
                if (struggledOnly.length > 0) {
                    mappedItems = struggledOnly;
                    isRemedialFiltered = true;
                }
            }

            if (config.shuffleItems && stage.id !== 'cuz' && stage.id !== 'dualar') {
                mappedItems = seededShuffle(mappedItems, `${stage.id}-${student?.uid || 'blank'}`);
            }

            let colCount = 6;
            if (config.columnDensity !== 'auto') {
                colCount = config.columnDensity;
            } else if (config.orientation === 'landscape') {
                // Yatay A4: en az satırda maksimum kelime boyutu (28-32 öğe için 8 sütun x 4 satır)
                if (mappedItems.length <= 6) colCount = 3;
                else if (mappedItems.length <= 12) colCount = 4;
                else if (mappedItems.length <= 20) colCount = 5;
                else if (mappedItems.length <= 24) colCount = 6;
                else if (mappedItems.length <= 32) colCount = 8;
                else colCount = Math.min(10, Math.ceil(mappedItems.length / 4));
            } else {
                if (mappedItems.length <= 12) colCount = 4;
                else if (mappedItems.length <= 20) colCount = 5;
                else colCount = 7;
            }

            const unit = ELIFBA_UNITS.find(u => u.id === stage.id);

            pages.push({
                pageKey: `${student?.uid || 'blank'}_${stage.id}`,
                stage,
                student,
                items: mappedItems,
                totalStageItems: rawItems.length,
                isRemedialFiltered,
                ruleText: unit?.description || stage.description || '',
                duaPronunciation: unit?.pronunciation,
                duaMeaning: unit?.meaning,
                isCuzStage: stage.id === 'cuz',
                isDuaStage: stage.id === 'dualar' || stage.category === 'dualar',
                colCount,
                progressStats:
                    stageRecord && (correct + help + wrong > 0 || typeof stageRecord.score === 'number')
                        ? { correct, help, wrong, score: stageRecord.score }
                        : undefined
            });
        }
    }

    return pages;
}

/**
 * Generates self-contained, print-ready A4 HTML document from built worksheet pages.
 */
export function renderWorksheetPrintHtml(
    pages: WorksheetPageModel[],
    config: WorksheetBuildConfig,
    origin: string
): string {
    const isColor = config.printColorMode === 'color';
    const isLandscape = config.orientation === 'landscape';
    const fitOnePage = config.fitSinglePage;
    const showHints = config.preset === 'quiz' ? false : config.showPronunciationHints;
    const showTracker = config.showParentWeeklyTracker || config.preset === 'homework';
    const dateStr = new Date().toLocaleDateString('tr-TR');

    const accentPrimary = isColor ? '#047857' : '#0f172a';
    const accentBg = isColor ? '#ecfdf5' : '#f8fafc';
    const accentBorder = isColor ? '#059669' : '#0f172a';

    const pagesHtml = pages
        .map((page, idx) => {
            const isLast = idx === pages.length - 1;
            const studentName = page.student?.displayName
                ? escapeHtml(page.student.displayName)
                : '...................................................';
            const studentNo = page.student?.studentNo ? escapeHtml(page.student.studentNo) : '..........';
            const classLabel = config.classNameLabel ? escapeHtml(config.classNameLabel) : '...............';

            let bodyGridHtml = '';
            if (page.isCuzStage) {
                const renderCuzRows = (startIdx: number, count: number) =>
                    Array.from({ length: count }, (_, i) => {
                        const juzNum = startIdx + i;
                        const startPage = (juzNum - 1) * 20 + 2;
                        const endPage = juzNum * 20 + 1;
                        return `
                            <tr>
                                <td style="text-align:center;font-weight:800;">${juzNum}. Cüz</td>
                                <td style="padding-left:6px;">Sayfa ${startPage}–${endPage}</td>
                                <td style="text-align:center;"><span class="sq"></span></td>
                                <td style="text-align:center;"><span class="sq"></span></td>
                                <td style="text-align:center;"><span class="sq"></span></td>
                                <td></td>
                            </tr>
                        `;
                    }).join('');

                if (isLandscape) {
                    bodyGridHtml = `
                        <div class="cuz-split-grid">
                            <table class="cuz-table">
                                <thead>
                                    <tr>
                                        <th style="width:44px;text-align:center;">Cüz</th>
                                        <th style="text-align:left;">Sayfa</th>
                                        <th style="width:42px;text-align:center;">1</th>
                                        <th style="width:42px;text-align:center;">2</th>
                                        <th style="width:42px;text-align:center;">3</th>
                                        <th style="width:54px;text-align:center;">İmza</th>
                                    </tr>
                                </thead>
                                <tbody>${renderCuzRows(1, 15)}</tbody>
                            </table>
                            <table class="cuz-table">
                                <thead>
                                    <tr>
                                        <th style="width:44px;text-align:center;">Cüz</th>
                                        <th style="text-align:left;">Sayfa</th>
                                        <th style="width:42px;text-align:center;">1</th>
                                        <th style="width:42px;text-align:center;">2</th>
                                        <th style="width:42px;text-align:center;">3</th>
                                        <th style="width:54px;text-align:center;">İmza</th>
                                    </tr>
                                </thead>
                                <tbody>${renderCuzRows(16, 15)}</tbody>
                            </table>
                        </div>
                    `;
                } else {
                    bodyGridHtml = `
                        <table class="cuz-table">
                            <thead>
                                <tr>
                                    <th style="width:46px;text-align:center;">Cüz</th>
                                    <th style="text-align:left;">Sûre ve Sayfa Aralığı</th>
                                    <th style="width:78px;text-align:center;">1. Okuma</th>
                                    <th style="width:78px;text-align:center;">2. Okuma</th>
                                    <th style="width:78px;text-align:center;">3. Okuma</th>
                                    <th style="width:86px;text-align:center;">Öğretmen İmza</th>
                                </tr>
                            </thead>
                            <tbody>${renderCuzRows(1, 30)}</tbody>
                        </table>
                    `;
                }
            } else {
                const cardsHtml = page.items
                    .map(item => {
                        const imgSrc = item.img ? (item.img.startsWith('http') ? item.img : `${origin}${item.img}`) : '';
                        const isStruggled = config.highlightStruggled && (item.status === '-' || item.status === 'o');
                        const cardClass = isStruggled
                            ? item.status === '-'
                                ? 'practice-card card-wrong'
                                : 'practice-card card-help'
                            : 'practice-card';

                        const repBoxes =
                            config.repetitionCount > 0
                                ? `<div class="repetition-boxes">${Array.from(
                                      { length: config.repetitionCount },
                                      (_, n) => `<span class="chk-item">${n + 1}<i class="chk-sq"></i></span>`
                                  ).join('')}</div>`
                                : '';

                        const statusTag =
                            config.highlightStruggled && item.status && item.status !== '+'
                                ? `<span class="status-pill ${item.status === '-' ? 'pill-wrong' : 'pill-help'}">${
                                      item.status === '-' ? 'Tekrar' : 'Yardım'
                                  }</span>`
                                : '';

                        const bottomLine = config.showPracticeLines
                            ? `<div class="practice-line"></div>`
                            : showHints
                              ? `<div class="card-bottom"><span class="card-name">${escapeHtml(item.reading || item.name)}</span></div>`
                              : config.preset === 'quiz'
                                ? `<div class="card-bottom quiz-blank"><span class="quiz-prompt">Okunuşu: ................</span></div>`
                                : '';

                        return `
                            <div class="${cardClass}">
                                <div class="card-top">
                                    <span class="card-num">#${item.index}</span>
                                    ${statusTag || repBoxes}
                                </div>
                                ${statusTag && repBoxes ? `<div class="card-rep-row">${repBoxes}</div>` : ''}
                                <div class="card-img-container">
                                    ${
                                        imgSrc
                                            ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name)}" class="card-img" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" /><div class="card-arabic-fallback" style="display:none;">${escapeHtml(item.arabic)}</div>`
                                            : `<div class="card-arabic-fallback">${escapeHtml(item.arabic)}</div>`
                                    }
                                </div>
                                ${bottomLine}
                            </div>
                        `;
                    })
                    .join('');

                const rowCount = Math.max(1, Math.ceil(page.items.length / page.colCount));
                const inlineGridStyle = fitOnePage
                    ? `grid-template-columns: repeat(${page.colCount}, minmax(0, 1fr)); grid-template-rows: repeat(${rowCount}, minmax(0, 1fr));`
                    : `grid-template-columns: repeat(${page.colCount}, minmax(0, 1fr));`;
                bodyGridHtml = `<div class="practice-grid" style="${inlineGridStyle}">${cardsHtml}</div>`;
            }

            const duaBoxHtml =
                config.showDuaText && (page.duaPronunciation || page.duaMeaning)
                    ? `
                    <div class="dua-text-box">
                        ${
                            page.duaPronunciation
                                ? `<div class="dua-row"><strong>Okunuşu:</strong> ${escapeHtml(page.duaPronunciation)}</div>`
                                : ''
                        }
                        ${
                            page.duaMeaning
                                ? `<div class="dua-row" style="margin-top:3px;"><strong>Anlamı:</strong> ${escapeHtml(page.duaMeaning)}</div>`
                                : ''
                        }
                    </div>
                `
                    : '';

            const weeklyTrackerHtml = showTracker
                ? `
                <div class="weekly-tracker">
                    <div class="weekly-title">📅 HAFTALIK EV OKUMA &amp; VELİ TAKİP ÇİZELGESİ (Her gün en az 5 dk sesli okutunuz)</div>
                    <div class="weekly-days">
                        ${['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']
                            .map(
                                day => `
                                <div class="day-cell">
                                    <span class="day-name">${day}</span>
                                    <div class="day-checks"><span><i class="sq-sm"></i> Okudu</span></div>
                                </div>
                            `
                            )
                            .join('')}
                    </div>
                </div>
            `
                : '';

            const modeBadgeText = page.isRemedialFiltered
                ? 'KİŞİYE ÖZEL TELAFİ KAĞIDI'
                : config.preset === 'quiz'
                  ? 'OKUMA SINAVI / YOKLAMA'
                  : config.preset === 'homework'
                    ? 'EV ÖDEVİ & VELİ TAKİP'
                    : 'ELİFBA & KUR’AN ÇALIŞMA YAPRAĞI';

            return `
                <div class="worksheet-page ${!isLast && config.pageBreakPerStep ? 'page-break' : ''}">
                    <div class="header-box">
                        <div class="header-left">
                            <div class="ministry-title">T.C. MİLLÎ EĞİTİM BAKANLIĞI • ${modeBadgeText}</div>
                            <div class="lesson-title">${escapeHtml(config.schoolTitle)}</div>
                            <div class="sheet-title">${escapeHtml(page.stage.title)}${
                page.isRemedialFiltered ? ` (${page.items.length}/${page.totalStageItems} Öncelikli Öğe)` : ''
            }</div>
                        </div>
                        <div class="header-right">
                            <div class="step-badge">ADIM ${page.stage.stepNumber}</div>
                            <div class="step-section">${escapeHtml(page.stage.sectionTitle || '')}</div>
                        </div>
                    </div>

                    <div class="student-info-strip">
                        <div class="info-item"><span class="info-label">Öğrenci:</span> <span class="info-value">${studentName}</span></div>
                        <div class="info-item"><span class="info-label">Sınıf/Şube:</span> <span class="info-value">${classLabel}</span></div>
                        <div class="info-item"><span class="info-label">No:</span> <span class="info-value">${studentNo}</span></div>
                        <div class="info-item"><span class="info-label">Tarih:</span> <span class="info-value">${dateStr}</span></div>
                    </div>

                    ${
                        config.showRuleBox && page.ruleText
                            ? `
                        <div class="instruction-box">
                            <div class="instruction-icon-tag">📖 YÖNERGE &amp; OKUMA KURALI</div>
                            <p class="instruction-desc">${escapeHtml(page.ruleText)}</p>
                            <p class="instruction-tip">${
                                config.preset === 'quiz'
                                    ? 'Aşağıdaki harf ve kelimeleri sırasıyla sağdan sola doğru öğretmeninize okuyunuz.'
                                    : 'Harf ve kelimeleri <b>sağdan sola</b> doğru okuyunuz; her doğru okumada ilgili kutucuğu işaretleyiniz.'
                            }</p>
                        </div>
                    `
                            : ''
                    }

                    ${bodyGridHtml}
                    ${duaBoxHtml}
                    ${weeklyTrackerHtml}

                    ${
                        config.showEvaluationRubric
                            ? `
                        <div class="footer-box">
                            <div class="rubric-box">
                                <span class="rubric-title">Öğretmen Değerlendirmesi:</span>
                                <div class="rubric-options">
                                    <span class="rubric-opt"><i class="sq"></i> Pekiyi (100)</span>
                                    <span class="rubric-opt"><i class="sq"></i> İyi (85)</span>
                                    <span class="rubric-opt"><i class="sq"></i> Orta (70)</span>
                                    <span class="rubric-opt"><i class="sq"></i> Tekrar Edilsin</span>
                                </div>
                                <div class="rubric-notes">
                                    <span>Puan: _____ / 100</span>
                                    ${
                                        config.customNote.trim()
                                            ? `<span style="margin-left:12px;">Öğretmen Notu: ${escapeHtml(config.customNote.trim())}</span>`
                                            : ''
                                    }
                                </div>
                            </div>
                            <div class="signature-box">
                                <div class="sign-item"><span>Öğretmen İmzası</span><div class="sign-line"></div></div>
                                <div class="sign-item"><span>Veli İmzası</span><div class="sign-line"></div></div>
                            </div>
                        </div>
                    `
                            : ''
                    }
                </div>
            `;
        })
        .join('');

    return `<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="utf-8" />
    <title>${escapeHtml(config.schoolTitle)} - Çalışma Yaprakları</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
    <style>
        @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: ${isLandscape ? '5mm 7mm' : '8mm 10mm 9mm 10mm'}; }
        * { box-sizing: border-box; }
        body {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            color: #0f172a;
            background: #ffffff;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
        .page-break { page-break-after: always; break-after: page; }
        .worksheet-page {
            ${
                fitOnePage
                    ? isLandscape
                        ? 'height: 196mm; max-height: 196mm; overflow: hidden;'
                        : 'height: 277mm; max-height: 277mm; overflow: hidden;'
                    : isLandscape
                      ? 'min-height: 194mm;'
                      : 'min-height: 274mm;'
            }
            display: flex;
            flex-direction: column;
            gap: ${isLandscape ? '3.5px' : '5px'};
            padding: 0;
        }
        .header-box {
            border-bottom: 2px solid #0f172a;
            padding-bottom: ${isLandscape ? '4px' : '6px'};
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            flex-shrink: 0;
        }
        .ministry-title { font-size: 8.5px; font-weight: 800; letter-spacing: 0.8px; color: ${accentPrimary}; }
        .lesson-title { font-size: 12.5px; font-weight: 900; color: #0f172a; margin-top: 1px; }
        .sheet-title { font-size: 10.5px; font-weight: 700; color: #334155; }
        .header-right { text-align: right; flex-shrink: 0; }
        .step-badge {
            display: inline-block;
            background: ${accentPrimary};
            color: #ffffff;
            font-size: 10.5px;
            font-weight: 900;
            padding: 2px 8px;
            border-radius: 5px;
        }
        .step-section { font-size: 9px; font-weight: 700; color: ${accentPrimary}; margin-top: 2px; }
        .student-info-strip {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            background: ${accentBg};
            border: 1px solid #cbd5e1;
            border-radius: 5px;
            padding: ${isLandscape ? '3px 9px' : '5px 10px'};
            font-size: 10px;
            flex-shrink: 0;
        }
        .info-label { font-weight: 700; color: #475569; }
        .info-value { font-weight: 800; color: #0f172a; }
        .instruction-box {
            background: ${accentBg};
            border: 1px solid #cbd5e1;
            border-left: 4px solid ${accentBorder};
            border-radius: 5px;
            padding: ${isLandscape ? '3.5px 8px' : '5px 9px'};
            flex-shrink: 0;
        }
        .instruction-icon-tag { font-size: 8.5px; font-weight: 800; color: ${accentPrimary}; }
        .instruction-desc {
            font-size: 9px;
            color: #1e293b;
            margin: 1px 0 0 0;
            line-height: 1.25;
            display: -webkit-box;
            -webkit-line-clamp: ${isLandscape ? '2' : '3'};
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
        .instruction-tip { font-size: 8.5px; color: #475569; margin: 1px 0 0 0; font-style: italic; ${isLandscape ? 'display: none;' : ''} }
        .practice-grid {
            display: grid;
            gap: ${isLandscape ? '4px' : '5px'};
            direction: rtl;
            flex: 1;
            min-height: 0;
            ${fitOnePage ? '' : 'align-content: start;'}
        }
        .practice-card {
            direction: ltr;
            border: 1.5px solid #0f172a;
            border-radius: 6px;
            background: #ffffff;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: ${isLandscape ? '2.5px' : '4px'};
            ${fitOnePage ? 'min-height: 0; height: 100%; overflow: hidden;' : `min-height: ${isLandscape ? '33mm' : '36mm'}; page-break-inside: avoid;`}
        }
        .card-wrong {
            border-width: 2px;
            border-color: ${isColor ? '#e11d48' : '#0f172a'};
            background: ${isColor ? '#fff1f2' : '#f1f5f9'};
        }
        .card-help {
            border-width: 2px;
            border-color: ${isColor ? '#d97706' : '#334155'};
            background: ${isColor ? '#fffbeb' : '#f8fafc'};
        }
        .card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 3px;
            font-size: 8.5px;
            border-bottom: 1px dashed #cbd5e1;
            padding-bottom: 2px;
        }
        .card-rep-row {
            display: flex;
            justify-content: center;
            padding-top: 2px;
        }
        .card-num { font-weight: 800; color: #64748b; }
        .status-pill {
            font-size: 7.5px;
            font-weight: 900;
            padding: 1px 4px;
            border-radius: 3px;
            text-transform: uppercase;
        }
        .pill-wrong { background: ${isColor ? '#ffe4e6' : '#0f172a'}; color: ${isColor ? '#9f1239' : '#ffffff'}; }
        .pill-help { background: ${isColor ? '#fef3c7' : '#475569'}; color: ${isColor ? '#92400e' : '#ffffff'}; }
        .repetition-boxes { display: flex; align-items: center; gap: 2px; flex-wrap: wrap; justify-content: flex-end; }
        .chk-item { display: inline-flex; align-items: center; gap: 1px; font-size: 7.5px; font-weight: 700; color: #475569; }
        .chk-sq { display: inline-block; width: 8.5px; height: 8.5px; border: 1px solid #0f172a; border-radius: 2px; background: #fff; }
        .card-img-container {
            display: flex;
            align-items: center;
            justify-content: center;
            ${fitOnePage ? 'height: auto; min-height: 0;' : `height: ${isLandscape ? '27mm' : '22mm'};`}
            padding: 1px;
            overflow: hidden;
            flex: 1;
        }
        .card-img { width: 100%; height: 100%; max-height: 100%; max-width: 100%; object-fit: contain; }
        .card-arabic-fallback { font-family: 'Amiri', serif; font-size: ${isLandscape ? '34px' : '28px'}; font-weight: 700; text-align: center; line-height: 1.05; }
        .card-bottom { border-top: 1px solid #e2e8f0; padding-top: 1px; text-align: center; flex-shrink: 0; }
        .card-name { font-size: 8px; font-weight: 800; color: #0f172a; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .quiz-prompt { font-size: 7.5px; color: #64748b; font-weight: 600; }
        .practice-line { border-top: 1px dotted #94a3b8; height: 11px; margin-top: 2px; flex-shrink: 0; }
        .cuz-split-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; flex: 1; align-items: start; }
        .cuz-table { width: 100%; border-collapse: collapse; font-size: ${isLandscape ? '9px' : '10px'}; border: 1.5px solid #0f172a; }
        .cuz-table th, .cuz-table td { padding: ${isLandscape ? '2px 4px' : '3px 5px'}; border: 1px solid #cbd5e1; }
        .cuz-table th { background: #f1f5f9; border-bottom: 1.5px solid #0f172a; font-weight: 800; }
        .dua-text-box {
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 6px 10px;
            background: #f8fafc;
            font-size: 9.5px;
            line-height: 1.4;
        }
        .weekly-tracker {
            border: 1.5px solid #0f172a;
            border-radius: 6px;
            padding: 5px 8px;
            background: ${accentBg};
            page-break-inside: avoid;
        }
        .weekly-title { font-size: 9px; font-weight: 900; color: ${accentPrimary}; margin-bottom: 4px; }
        .weekly-days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
        .day-cell { border: 1px solid #cbd5e1; border-radius: 4px; background: #fff; padding: 3px; text-align: center; }
        .day-name { display: block; font-size: 8px; font-weight: 800; color: #0f172a; }
        .day-checks { font-size: 7.5px; color: #475569; margin-top: 2px; display: flex; align-items: center; justify-content: center; gap: 2px; }
        .sq-sm { display: inline-block; width: 8px; height: 8px; border: 1px solid #0f172a; border-radius: 2px; }
        .footer-box {
            border-top: 1.5px solid #0f172a;
            padding-top: 6px;
            margin-top: auto;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 10px;
            page-break-inside: avoid;
        }
        .rubric-box { flex: 1; }
        .rubric-title { font-weight: 800; display: block; margin-bottom: 3px; }
        .rubric-options { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 3px; }
        .rubric-opt { display: inline-flex; align-items: center; gap: 3px; font-weight: 600; }
        .sq { display: inline-block; width: 10px; height: 10px; border: 1.5px solid #0f172a; border-radius: 2px; vertical-align: middle; }
        .rubric-notes { font-weight: 700; color: #334155; }
        .signature-box { display: flex; gap: 20px; text-align: center; }
        .sign-item span { font-weight: 700; font-size: 9.5px; color: #475569; display: block; }
        .sign-line { width: 76px; border-bottom: 1px dotted #0f172a; margin-top: 20px; }
    </style>
</head>
<body>
    ${pagesHtml}
    <script>
        (function() {
            var imgs = Array.prototype.slice.call(document.images || []);
            var done = 0;
            var printed = false;
            function tryPrint() {
                if (printed) return;
                printed = true;
                setTimeout(function() { window.focus(); window.print(); }, 250);
            }
            if (imgs.length === 0) {
                window.onload = tryPrint;
                return;
            }
            imgs.forEach(function(img) {
                if (img.complete) {
                    done++;
                    if (done >= imgs.length) tryPrint();
                } else {
                    img.addEventListener('load', function() { done++; if (done >= imgs.length) tryPrint(); });
                    img.addEventListener('error', function() { done++; if (done >= imgs.length) tryPrint(); });
                }
            });
            setTimeout(tryPrint, 2500);
        })();
    </script>
</body>
</html>`;
}
