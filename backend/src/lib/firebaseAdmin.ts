import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const serviceAccount = require('./serviceAccountKey.json');

const firebaseApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
      credential: cert(serviceAccount),
    });

export const adminAuth = getAuth(firebaseApp);
