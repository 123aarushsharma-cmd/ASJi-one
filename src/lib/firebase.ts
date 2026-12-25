import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  setLogLevel,
  doc,
  getDocFromServer,
  type Firestore,
} from "firebase/firestore";
import { getAuth, type Auth } from "firebase/auth";
import {
  apiKey as firebaseApiKey,
  authDomain as firebaseAuthDomain,
  projectId as firebaseProjectId,
  storageBucket as firebaseStorageBucket,
  messagingSenderId as firebaseMessagingSenderId,
  appId as firebaseAppId,
  firestoreDatabaseId as firebaseDatabaseId,
} from "../../firebase-applet-config.json";

// Silence connection warnings in offline/preview sandbox environments
try {
  setLogLevel("silent");
} catch {
  // Ignore in environments where setLogLevel is unavailable
}

let app: FirebaseApp;

if (!getApps().length) {
  app = initializeApp({
    apiKey: firebaseApiKey,
    authDomain: firebaseAuthDomain,
    projectId: firebaseProjectId,
    storageBucket: firebaseStorageBucket,
    messagingSenderId: firebaseMessagingSenderId,
    appId: firebaseAppId,
  });
} else {
  app = getApp();
}

let dbInstance: Firestore;
const targetDatabaseId = firebaseDatabaseId || "(default)";

try {
  dbInstance = initializeFirestore(
    app,
    typeof window !== "undefined" ? { experimentalForceLongPolling: true } : {},
    targetDatabaseId,
  );
} catch {
  dbInstance = getFirestore(app, targetDatabaseId);
}

export const db: Firestore = dbInstance;
export const auth: Auth = getAuth(app);
export { app };

if (typeof window !== "undefined") {
  (async function testConnection() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }
    try {
      await getDocFromServer(doc(dbInstance, "test", "connection"));
    } catch (error) {
      if (error instanceof Error && error.message.includes("the client is offline")) {
        // Retry once after brief settle delay to avoid false positives during iframe/proxy warm-up
        await new Promise((resolve) => setTimeout(resolve, 1200));
        try {
          await getDocFromServer(doc(dbInstance, "test", "connection"));
        } catch (retryError) {
          if (retryError instanceof Error && retryError.message.includes("the client is offline")) {
            console.error("Please check your Firebase configuration.");
          }
        }
      }
    }
  })();
}
