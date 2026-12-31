/**
 * Deneme (beceri temelli) sorularını ve otomatik denemeleri Firestore'dan
 * `public/curriculum` altına statik JSON olarak yazar.
 *
 * Kullanım: node scripts/sync-deneme-static.js
 * (Gerekli ortam değişkenleri .env.local / .env içinden okunur.)
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const admin = require('firebase-admin');

dotenv.config({ path: path.join(process.cwd(), '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env') });

const CURRICULUM_DIR = path.join(process.cwd(), 'public', 'curriculum');
const EXAM_QUESTIONS_DIR = path.join(CURRICULUM_DIR, 'examQuestions');
const AUTO_EXAMS_PATH = path.join(CURRICULUM_DIR, 'auto-exams.json');
const EXAM_COUNTS_PATH = path.join(CURRICULUM_DIR, 'exam-question-counts.json');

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

async function main() {
  if (!process.env.FIREBASE_PRIVATE_KEY) {
    throw new Error('Firebase Admin kimlik bilgileri bulunamadı (.env.local).');
  }
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
  }
  const db = admin.firestore();

  const [skillSnap, autoSnap] = await Promise.all([
    db.collection('examQuestions').where('isSkillBased', '==', true).get(),
    db.collection('assignments').where('isAutoExam', '==', true).get(),
  ]);

  const byTopic = new Map();
  const index = {};
  for (const doc of skillSnap.docs) {
    const data = serialize(doc.data());
    const topicId = String(data.topicId || '').trim();
    if (!topicId) continue;
    const question = { id: doc.id, ...data };
    if (!byTopic.has(topicId)) byTopic.set(topicId, []);
    byTopic.get(topicId).push(question);
    index[doc.id] = topicId;
  }

  fs.mkdirSync(EXAM_QUESTIONS_DIR, { recursive: true });
  const counts = {};
  let totalQuestionBytes = 0;
  const topicIds = Array.from(byTopic.keys()).sort();
  for (const topicId of topicIds) {
    const list = byTopic.get(topicId).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const filePath = path.join(EXAM_QUESTIONS_DIR, `${topicId.replace(/[^a-zA-Z0-9_-]/g, '')}.json`);
    const json = JSON.stringify(list, null, 2);
    totalQuestionBytes += json.length;
    writeJson(filePath, list);
    counts[topicId] = list.length;
  }

  const sortedIndex = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
  writeJson(path.join(EXAM_QUESTIONS_DIR, 'index.json'), sortedIndex);
  writeJson(EXAM_COUNTS_PATH, counts);

  const exams = autoSnap.docs
    .map(doc => {
      const data = serialize(doc.data());
      const topicId = String(data.autoExamTopicId || data.topicIds?.[0] || '').trim();
      const topicName = String(data.topicName || data.topicNames?.[0] || data.title || '').trim();
      return {
        id: doc.id,
        title: String(data.title || ''),
        classId: String(data.classId || ''),
        className: String(data.className || ''),
        courseId: String(data.courseId || ''),
        courseName: String(data.courseName || ''),
        unitId: String(data.unitId || ''),
        unitName: String(data.unitName || ''),
        topicId,
        topicName,
        targetGrade: String(data.targetGrade || (String(data.className || '').match(/\d+/) || [''])[0] || ''),
        setNumber: Number(data.autoExamSetNumber) || 1,
        questionIds: Array.isArray(data.questionIds) ? data.questionIds : [],
        duration: Number(data.duration) || 20,
        sortOrder: Number(data.autoExamSortOrder) || 0,
        createdAt: data.createdAt || new Date().toISOString(),
      };
    })
    .sort((a, b) => (a.sortOrder - b.sortOrder) || (a.setNumber - b.setNumber) || a.id.localeCompare(b.id));

  const autoPayload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    exams,
  };
  writeJson(AUTO_EXAMS_PATH, autoPayload);

  console.log(
    `Statik deneme verileri güncellendi: ${skillSnap.size} soru, ${topicIds.length} konu, ${exams.length} otomatik deneme.`
  );
  console.log(
    `Boyutlar: sorular ~${(totalQuestionBytes / 1024).toFixed(0)} KB, otomatik denemeler ~${(
      JSON.stringify(autoPayload).length / 1024
    ).toFixed(0)} KB`
  );
  process.exit(0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
