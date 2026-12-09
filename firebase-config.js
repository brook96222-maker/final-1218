// Public Firebase Web App settings for the dedicated ledger project "final".
// These values identify the client app; provider secrets must never be committed.
export const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyDQHdpv701QxyTnJQhnDn699q7LfE6Kdbs",
  authDomain: "final-cd895.firebaseapp.com",
  projectId: "final-cd895",
  storageBucket: "final-cd895.firebasestorage.app",
  messagingSenderId: "814529631577",
  appId: "1:814529631577:web:d140b6e88168e23987e848",
  // Custom OIDC requires Firebase Authentication with Identity Platform.
  // Keep LINE unavailable until that provider has been enabled for this project.
  lineLoginEnabled: false
});
