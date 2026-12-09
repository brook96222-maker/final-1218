import { firebaseConfig } from "./firebase-config.js?v=final-project-2";

const FIREBASE_SDK_BASE = "https://www.gstatic.com/firebasejs/13.4.0/";
let corePromise;

export function getFirebaseCore() {
  if (!corePromise) {
    corePromise = Promise.all([
      import(FIREBASE_SDK_BASE + "firebase-app.js"),
      import(FIREBASE_SDK_BASE + "firebase-auth.js"),
      import(FIREBASE_SDK_BASE + "firebase-firestore.js")
    ]).then(function(sdk) {
      const appSdk = sdk[0];
      const app = appSdk.getApps().some(function(item) { return item.name === "[DEFAULT]"; })
        ? appSdk.getApp()
        : appSdk.initializeApp(firebaseConfig);
      return { app, authSdk: sdk[1], firestoreSdk: sdk[2] };
    }).catch(function(error) {
      corePromise = null;
      throw error;
    });
  }
  return corePromise;
}
