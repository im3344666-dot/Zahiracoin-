import { Firestore } from '@google-cloud/firestore';
const db = new Firestore({
  projectId: "gen-lang-client-0371261325",
  databaseId: "ai-studio-04b493d6-2ba2-4038-b5f2-45a758dcdfc0"
});
async function main() {
  try {
    await db.collection('test').doc('test').set({a:1});
    console.log('success');
  } catch (e) {
    console.error(e);
  }
}
main();
