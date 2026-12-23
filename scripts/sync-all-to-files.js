const fs = require('fs');
const path = require('path');
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: "AIzaSyCcMLHz5eLpV10YMXFkNSCVxYhxR6WxyBs",
  authDomain: "tamuyum.firebaseapp.com",
  projectId: "tamuyum",
  storageBucket: "tamuyum.appspot.com",
  messagingSenderId: "912689470856",
  appId: "1:912689470856:web:42898bb6fdc9c4dfa22e3d"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

function serialize(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(serialize);
  if (typeof value?.toDate === 'function') return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = serialize(v);
    return out;
  }
  return value;
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function writeText(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, text, 'utf8');
}

function cleanStaleFiles(dir, keepIds) {
  if (!fs.existsSync(dir)) return 0;
  let removed = 0;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json') && !file.endsWith('.html')) continue;
    if (file === 'index.json') continue;
    const id = file.replace(/\.(json|html)$/, '');
    if (!keepIds.has(id)) {
      try {
        fs.unlinkSync(path.join(dir, file));
        removed++;
      } catch {}
    }
  }
  return removed;
}

function trCompare(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'tr', { numeric: true });
}

function makeSummary(test) {
  const questions = Array.isArray(test.questions) ? test.questions : [];
  return {
    id: test.id,
    title: test.title || 'İsimsiz Test',
    description: test.description || '',
    className: test.className || '',
    courseName: test.courseName || '',
    defaultDurationSeconds: test.defaultDurationSeconds || 0,
    questionCount: questions.length,
    mcqCount: questions.filter(q => q.type === 'mcq').length,
    openEndedCount: questions.filter(q => q.type === 'open_ended').length,
    createdAt: test.createdAt || new Date().toISOString(),
  };
}

async function syncAll() {
  console.log('🚀 Firestore verilerini yerel dosyalara senkronize etme başlatılıyor...');

  const curriculumDir = path.join(process.cwd(), 'public', 'curriculum');
  const activitiesDir = path.join(curriculumDir, 'activities');
  const activityItemsDir = path.join(curriculumDir, 'activityItems');
  const activityItemsLegacyDir = path.join(curriculumDir, 'activity-items');
  const questionsDir = path.join(curriculumDir, 'questions');
  const flowsDir = path.join(curriculumDir, 'flows');
  const ozetlerDir = path.join(curriculumDir, 'ozetler');
  const yazilacaklarDir = path.join(curriculumDir, 'yazilacaklar');
  const extraPagesDir = path.join(curriculumDir, 'extra-pages');
  const classTestsDir = path.join(curriculumDir, 'class-tests');

  for (const dir of [curriculumDir, activitiesDir, activityItemsDir, activityItemsLegacyDir, questionsDir, flowsDir, ozetlerDir, yazilacaklarDir, extraPagesDir, classTestsDir]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const stats = {
    questions: 0,
    steps: 0,
    ozetler: 0,
    notes: 0,
    activities: 0,
    definitions: 0,
  };

  // 1. SANAL ÖĞRENCİLER
  console.log('👤 Sanal öğrenciler (role === guest) çekiliyor...');
  try {
    const guestSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'guest')));
    const seen = new Set();
    const guestStudents = [];
    for (const docSnap of guestSnap.docs) {
      const data = serialize(docSnap.data());
      const student = {
        uid: docSnap.id,
        displayName: data.displayName || 'Öğrenci',
        class: data.class || '',
        role: 'guest',
        avatar: data.avatar || null,
        score: data.score || 0,
        createdAt: data.createdAt || null,
      };
      const key = `${String(student.displayName).trim().toLocaleLowerCase('tr-TR')}|${String(student.class).trim().toLocaleLowerCase('tr-TR')}`;
      if (seen.has(student.uid) || seen.has(key)) continue;
      seen.add(student.uid);
      seen.add(key);
      guestStudents.push(student);
    }
    writeJson(path.join(curriculumDir, 'guest-students.json'), guestStudents);
    console.log(`✅ ${guestStudents.length} adet sanal öğrenci kaydedildi.`);
  } catch (err) {
    console.warn('⚠️ Sanal öğrenciler çekilirken hata:', err.message);
  }

  // 2. SINIFLAR
  console.log('🏫 Sınıf listesi çekiliyor...');
  let classesList = [];
  try {
    const classSnap = await getDocs(collection(db, 'classes'));
    classesList = classSnap.docs.map(docSnap => ({ id: docSnap.id, ...serialize(docSnap.data()) }));
    writeJson(path.join(curriculumDir, 'classes.json'), classesList);
    console.log(`✅ ${classesList.length} adet sınıf kaydedildi.`);
  } catch (err) {
    console.warn('⚠️ Sınıflar çekilirken hata:', err.message);
  }

  // 3. ETKİNLİKLER
  console.log('📦 Etkinlik verileri çekiliyor...');
  try {
    const actSnap = await getDocs(collection(db, 'activityItems'));
    console.log(`📦 Toplam ${actSnap.size} adet etkinlik verisi bulundu.`);
    const actByTopic = {};
    let definitionsCount = 0;
    actSnap.forEach(docSnap => {
      const data = { id: docSnap.id, ...serialize(docSnap.data()) };
      const topicId = data.topicId;
      if (!topicId) return;
      if (!actByTopic[topicId]) actByTopic[topicId] = [];
      actByTopic[topicId].push(data);
      if (data.type === 'definition' || data.type === 'concept') definitionsCount++;
    });

    const activityCounts = {};
    const keepTopicIds = new Set();
    for (const [topicId, items] of Object.entries(actByTopic)) {
      keepTopicIds.add(topicId);
      const jsonStr = JSON.stringify(items, null, 2);
      writeText(path.join(activitiesDir, `${topicId}.json`), jsonStr);
      writeText(path.join(activityItemsDir, `${topicId}.json`), jsonStr);
      writeText(path.join(activityItemsLegacyDir, `${topicId}.json`), jsonStr);
      activityCounts[topicId] = items.length;
      stats.activities += items.length;
    }
    stats.definitions = definitionsCount;
    writeJson(path.join(curriculumDir, 'activity-counts.json'), activityCounts);
    const removedAct = cleanStaleFiles(activitiesDir, keepTopicIds)
      + cleanStaleFiles(activityItemsDir, keepTopicIds)
      + cleanStaleFiles(activityItemsLegacyDir, keepTopicIds);
    console.log(`✅ ${Object.keys(actByTopic).length} konu için etkinlik dosyaları güncellendi (silinen: ${removedAct}).`);
  } catch (err) {
    console.warn('⚠️ Etkinlikler çekilirken hata:', err.message);
  }

  // 4. SORULAR
  console.log('❓ Soru verileri çekiliyor...');
  try {
    const qSnap = await getDocs(collection(db, 'questions'));
    console.log(`❓ Toplam ${qSnap.size} adet soru verisi bulundu.`);
    const qByTopic = {};
    qSnap.forEach(docSnap => {
      const data = { id: docSnap.id, ...serialize(docSnap.data()) };
      const topicId = data.topicId;
      if (!topicId) return;
      if (!qByTopic[topicId]) qByTopic[topicId] = [];
      qByTopic[topicId].push(data);
    });

    const questionCounts = {};
    const keepTopicIds = new Set();
    for (const [topicId, questions] of Object.entries(qByTopic)) {
      keepTopicIds.add(topicId);
      writeJson(path.join(questionsDir, `${topicId}.json`), questions);
      questionCounts[topicId] = questions.length;
      stats.questions += questions.length;
    }
    writeJson(path.join(curriculumDir, 'question-counts.json'), questionCounts);
    const removedQ = cleanStaleFiles(questionsDir, keepTopicIds);
    console.log(`✅ ${Object.keys(qByTopic).length} konu için soru dosyaları güncellendi (silinen: ${removedQ}).`);
  } catch (err) {
    console.warn('⚠️ Sorular çekilirken hata:', err.message);
  }

  // 5. EKSTRA SAYFALAR
  console.log('📄 Ekstra sayfalar (extraPages) çekiliyor...');
  try {
    const extraSnap = await getDocs(collection(db, 'extraPages'));
    const allExtraPages = [];
    const keepIds = new Set();
    for (const docSnap of extraSnap.docs) {
      const data = serialize(docSnap.data());
      const pageData = {
        id: docSnap.id,
        title: data.title || 'İsimsiz Sayfa',
        category: data.category || 'Genel',
        description: data.description || '',
        isPublished: data.isPublished !== undefined ? data.isPublished : true,
        htmlContent: data.htmlContent || '',
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
      };
      keepIds.add(docSnap.id);
      writeJson(path.join(extraPagesDir, `${docSnap.id}.json`), pageData);
      const isExternalLink = typeof pageData.htmlContent === 'string' && pageData.htmlContent.startsWith('URL::');
      allExtraPages.push({
        id: pageData.id,
        title: pageData.title,
        category: pageData.category,
        description: pageData.description,
        isPublished: pageData.isPublished,
        htmlContent: isExternalLink ? pageData.htmlContent : '',
        createdAt: pageData.createdAt,
        updatedAt: pageData.updatedAt,
      });
    }
    allExtraPages.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
    writeJson(path.join(extraPagesDir, 'index.json'), allExtraPages);
    const removedExtra = cleanStaleFiles(extraPagesDir, keepIds);
    console.log(`✅ ${allExtraPages.length} ekstra sayfa kaydedildi (silinen: ${removedExtra}).`);
  } catch (err) {
    console.warn('⚠️ Ekstra sayfalar senkronize edilirken hata:', err.message);
  }

  // 6. TOPLU TESTLER
  console.log('📝 Toplu testler (class_tests) çekiliyor...');
  try {
    const testsSnap = await getDocs(collection(db, 'class_tests'));
    const index = [];
    const keepIds = new Set();
    for (const docSnap of testsSnap.docs) {
      const test = { ...serialize(docSnap.data()), id: docSnap.id };
      keepIds.add(docSnap.id);
      writeJson(path.join(classTestsDir, `${docSnap.id}.json`), test);
      index.push(makeSummary(test));
    }
    index.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    writeJson(path.join(classTestsDir, 'index.json'), index);
    const removedTests = cleanStaleFiles(classTestsDir, keepIds);
    console.log(`✅ ${index.length} toplu test kaydedildi (silinen: ${removedTests}).`);
  } catch (err) {
    console.warn('⚠️ Toplu testler çekilirken hata:', err.message);
  }

  // 7. DERS / ÜNİTE / KONU: akışlar, özetler, yazılacaklar, kaynak metinler ve manifest
  console.log('📚 Ders akışları, özetler, notlar ve manifest Firestore üzerinden çekiliyor...');
  try {
    const gradeToClass = new Map();
    for (const c of classesList) {
      const rawName = String(c.name || '');
      const numeric = rawName.replace(/[^0-9]/g, '');
      const grade = numeric || rawName.trim() || c.id;
      if (grade && !gradeToClass.has(grade)) gradeToClass.set(grade, c);
    }

    const newClassGroups = [];
    for (const [grade] of gradeToClass.entries()) {
      newClassGroups.push({ name: grade, courses: [] });
    }
    newClassGroups.sort((a, b) => Number(a.name) - Number(b.name) || trCompare(a.name, b.name));

    const sourceData = { topics: {}, units: {} };
    const writtenFlows = new Set();
    const writtenOzetler = new Set();
    const writtenYazilacaklar = new Set();

    const coursesSnap = await getDocs(collection(db, 'courses'));
    for (const courseDoc of coursesSnap.docs) {
      const courseData = serialize(courseDoc.data());
      const classObj = classesList.find(c => c.id === courseData.classId);
      let grade = '';
      if (classObj) {
        for (const [g, cls] of gradeToClass.entries()) {
          if (cls.id === classObj.id) { grade = g; break; }
        }
      }
      const classGroup = newClassGroups.find(g => g.name === grade) || null;

      const unitsSnap = await getDocs(collection(db, 'courses', courseDoc.id, 'units'));
      const unitsData = unitsSnap.docs.map(d => ({ id: d.id, ...serialize(d.data()) }));
      unitsData.sort((a, b) => trCompare(a.title, b.title));

      const courseUnits = [];
      for (const unitData of unitsData) {
        const unitId = unitData.id;

        if (typeof unitData.sourceText === 'string' && unitData.sourceText.trim()) {
          sourceData.units[unitId] = unitData.sourceText.trim();
        }

        const unitHasFlow = Array.isArray(unitData.steps) && unitData.steps.length > 0;
        if (unitHasFlow) {
          writeJson(path.join(flowsDir, `${unitId}.json`), unitData.steps);
          writtenFlows.add(unitId);
          stats.steps += unitData.steps.length;
        }

        const unitHasOzet = typeof unitData.htmlContent === 'string' && unitData.htmlContent.trim().length > 0;
        if (unitHasOzet) {
          writeText(path.join(ozetlerDir, `${unitId}.html`), unitData.htmlContent);
          writtenOzetler.add(unitId);
          stats.ozetler++;
        }

        if (unitData.writingContent && typeof unitData.writingContent === 'object') {
          const hasNotes = Array.isArray(unitData.writingContent.notes) && unitData.writingContent.notes.length > 0;
          const hasDefs = Array.isArray(unitData.writingContent.conceptDefinitions) && unitData.writingContent.conceptDefinitions.length > 0;
          if (hasNotes || hasDefs) {
            writeJson(path.join(yazilacaklarDir, `${unitId}.json`), unitData.writingContent);
            writtenYazilacaklar.add(unitId);
            stats.notes += Array.isArray(unitData.writingContent.notes) ? unitData.writingContent.notes.length : 0;
          }
        }

        const topicsSnap = await getDocs(collection(db, 'courses', courseDoc.id, 'units', unitId, 'topics'));
        const topicsData = topicsSnap.docs.map(d => ({ id: d.id, ...serialize(d.data()) }));
        topicsData.sort((a, b) => trCompare(a.title, b.title));

        const unitTopics = [];
        for (const topicData of topicsData) {
          const topicId = topicData.id;

          if (typeof topicData.sourceText === 'string' && topicData.sourceText.trim()) {
            sourceData.topics[topicId] = topicData.sourceText.trim();
          }

          const hasSteps = Array.isArray(topicData.steps) && topicData.steps.length > 0;
          if (hasSteps) {
            writeJson(path.join(flowsDir, `${topicId}.json`), topicData.steps);
            writtenFlows.add(topicId);
            stats.steps += topicData.steps.length;
          }

          const hasOzet = typeof topicData.htmlContent === 'string' && topicData.htmlContent.trim().length > 0;
          if (hasOzet) {
            writeText(path.join(ozetlerDir, `${topicId}.html`), topicData.htmlContent);
            writtenOzetler.add(topicId);
            stats.ozetler++;
          }

          let hasYazilacaklar = false;
          if (topicData.writingContent && typeof topicData.writingContent === 'object') {
            const hasNotes = Array.isArray(topicData.writingContent.notes) && topicData.writingContent.notes.length > 0;
            const hasDefs = Array.isArray(topicData.writingContent.conceptDefinitions) && topicData.writingContent.conceptDefinitions.length > 0;
            if (hasNotes || hasDefs) {
              writeJson(path.join(yazilacaklarDir, `${topicId}.json`), topicData.writingContent);
              writtenYazilacaklar.add(topicId);
              hasYazilacaklar = true;
              stats.notes += Array.isArray(topicData.writingContent.notes) ? topicData.writingContent.notes.length : 0;
            }
          }

          unitTopics.push({
            id: topicId,
            title: topicData.title || 'İsimsiz Konu',
            hasOzetContent: hasOzet || topicData.hasOzetContent === true,
            hasFlowContent: hasSteps || topicData.hasFlowContent === true,
            hasYazilacaklarContent: hasYazilacaklar || topicData.hasYazilacaklarContent === true || (typeof topicData.sourceText === 'string' && topicData.sourceText.trim().length > 0),
            isPublished: topicData.isPublished ?? true,
          });
        }

        courseUnits.push({
          id: unitId,
          title: unitData.title || 'İsimsiz Ünite',
          hasUnitOzet: unitHasOzet || unitData.hasUnitOzet === true,
          hasFlowContent: unitHasFlow || unitData.hasFlowContent === true,
          topics: unitTopics,
        });
      }

      if (classGroup) {
        classGroup.courses.push({
          id: courseDoc.id,
          title: courseData.title || 'Ders',
          units: courseUnits,
        });
      }
    }

    writeJson(path.join(curriculumDir, 'source-texts.json'), sourceData);
    writeJson(path.join(curriculumDir, 'manifest.json'), { classGroups: newClassGroups });

    const removedFlows = cleanStaleFiles(flowsDir, writtenFlows);
    const removedOzetler = cleanStaleFiles(ozetlerDir, writtenOzetler);
    const removedYazilacaklar = cleanStaleFiles(yazilacaklarDir, writtenYazilacaklar);
    console.log(`✅ ${writtenFlows.size} akış, ${writtenOzetler.size} özet, ${writtenYazilacaklar.size} yazılacaklar dosyası ve manifest.json güncellendi (silinen: ${removedFlows + removedOzetler + removedYazilacaklar}).`);
  } catch (err) {
    console.warn('⚠️ Ders/ünite/konu senkronize edilirken hata:', err.message);
  }

  // 8. version.json
  const versionPath = path.join(curriculumDir, 'version.json');
  let existingVersion = {};
  try {
    existingVersion = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
  } catch {}

  const now = Math.max(Date.now(), (typeof existingVersion.version === 'number' ? existingVersion.version + 1 : 0));
  const { files: _legacyFiles, ...versionBase } = existingVersion;
  const nextVersion = {
    ...versionBase,
    version: now,
    syncVersion: now,
    updatedAt: new Date(now).toISOString(),
    stats,
  };
  writeJson(versionPath, nextVersion);
  console.log(`✅ version.json güncellendi (v${now}).`);

  console.log('\n🎉 Tüm Akıllı Tahta verileri başarıyla yerel dosyalara aktarıldı!');
  process.exit(0);
}

syncAll().catch(err => {
  console.error('❌ Senkronizasyon hatası:', err);
  process.exit(1);
});
