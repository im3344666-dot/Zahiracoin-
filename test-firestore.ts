import fs from 'fs';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp({...config, firestoreDatabaseId: config.firestoreDatabaseId});
const db = getFirestore(app);

setDoc(doc(db, "test", "test"), { a: 1 }).then(() => {
  console.log('success');
  process.exit(0);
}).catch(e => {
  console.error(e);
  process.exit(1);
});
