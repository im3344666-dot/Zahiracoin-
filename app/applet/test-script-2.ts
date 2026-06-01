import fs from 'fs';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const firebaseApp = initializeApp(firebaseConfig);
const dbStore = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

async function run() {
   const DB_DOC = doc(dbStore, 'db', 'main');
   const snapshot = await getDoc(DB_DOC);
   if (snapshot.exists()) {
       const data = snapshot.data();
       console.log('User types:', typeof data.users, Array.isArray(data.users) ? 'array' : 'object');
       console.log('User keys:', Object.keys(data.users || {}));
       console.log('length::', Object.keys(data.users || {}).length);
   }
   process.exit(0);
}
run();
