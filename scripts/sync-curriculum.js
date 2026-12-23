const fs = require('fs');
const path = require('path');
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');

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

function cleanStaleFiles(dir, keepIds) {
  if (!fs.existsSync(dir)) return 0;
  let removed = 0;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const id = file.replace(/\.json$/, '');
    if (!keepIds.has(id)) {
      try {
        fs.unlinkSync(path.join(dir, file));
        removed++;
      } catch {}
    }
  }
  return removed;
}

async function syncAll() {
  console.log('🔄 Firestore veritabanından etkinlik ve soru verileri çekiliyor...');

  const curriculumDir = path.join(process.cwd(), 'public', 'curriculum');
  const activitiesDir = path.join(curriculumDir, 'activities');
  const activityItemsDir = path.join(curriculumDir, 'activityItems');
  const activityItemsLegacyDir = path.join(curriculumDir, 'activity-items');
  const questionsDir = path.join(curriculumDir, 'questions');

  for (const dir of [activitiesDir, activityItemsDir, activityItemsLegacyDir, questionsDir]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const actSnap = await getDocs(collection(db, 'activityItems'));
  console.log(`📦 Toplam ${actSnap.size} adet etkinlik verisi bulundu.`);

  const actByTopic = {};
  actSnap.forEach(docSnap => {
    const data = { id: docSnap.id, ...serialize(docSnap.data()) };
    const topicId = data.topicId;
    if (!topicId) return;
    if (!actByTopic[topicId]) actByTopic[topicId] = [];
    actByTopic[topicId].push(data);
  });

  const activityCounts = {};
  const keepActIds = new Set();
  for (const [topicId, items] of Object.entries(actByTopic)) {
    keepActIds.add(topicId);
    const jsonStr = JSON.stringify(items, null, 2);
    fs.writeFileSync(path.join(activitiesDir, `${topicId}.json`), jsonStr, 'utf8');
    fs.writeFileSync(path.join(activityItemsDir, `${topicId}.json`), jsonStr, 'utf8');
    fs.writeFileSync(path.join(activityItemsLegacyDir, `${topicId}.json`), jsonStr, 'utf8');
    activityCounts[topicId] = items.length;
  }
  writeJson(path.join(curriculumDir, 'activity-counts.json'), activityCounts);
  const removedAct = cleanStaleFiles(activitiesDir, keepActIds)
    + cleanStaleFiles(activityItemsDir, keepActIds)
    + cleanStaleFiles(activityItemsLegacyDir, keepActIds);
  console.log(`✅ ${Object.keys(actByTopic).length} farklı konu için etkinlik dosyaları güncellendi (silinen: ${removedAct}).`);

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
  const keepQIds = new Set();
  for (const [topicId, questions] of Object.entries(qByTopic)) {
    keepQIds.add(topicId);
    writeJson(path.join(questionsDir, `${topicId}.json`), questions);
    questionCounts[topicId] = questions.length;
  }
  writeJson(path.join(curriculumDir, 'question-counts.json'), questionCounts);
  const removedQ = cleanStaleFiles(questionsDir, keepQIds);
  console.log(`✅ ${Object.keys(qByTopic).length} farklı konu için soru dosyaları güncellendi (silinen: ${removedQ}).`);

  // version.json güncelle (tarayıcılar yeni dosyaları hemen çeksin)
  const versionPath = path.join(curriculumDir, 'version.json');
  let existingVersion = {};
  try {
    existingVersion = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
  } catch {}
  const now = Math.max(Date.now(), (typeof existingVersion.version === 'number' ? existingVersion.version + 1 : 0));
  const { files: _legacyFiles, ...versionBase } = existingVersion;
  writeJson(versionPath, {
    ...versionBase,
    version: now,
    syncVersion: now,
    updatedAt: new Date(now).toISOString(),
  });
  console.log('✅ version.json güncellendi.');

  console.log('\n🎉 Senkronizasyon başarıyla tamamlandı!');
  process.exit(0);
}

syncAll().catch(err => {
  console.error('❌ Senkronizasyon hatası:', err);
  process.exit(1);
});
