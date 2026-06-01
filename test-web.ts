import fs from "fs";
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function main() {
  try {
    await setDoc(doc(db, 'test', 'test'), {a: 2});
    console.log('success');
  } catch (e) {
    console.error(e);
  }
}
main();
