// The database connection. This file, and the database library with it, loads in the
// background after the first page shows: import it through loadDb() in dataLoader.ts,
// except from services/firestore/, which is itself loaded that way.
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import { app } from './firebase';

export const db = (() => {
  try {
    return initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
})();

// Library functions used outside services/firestore/. Those files get them from
// loadDb() rather than importing 'firebase/firestore', which would load it up front.
export {
  arrayUnion,
  collection,
  collectionGroup,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
