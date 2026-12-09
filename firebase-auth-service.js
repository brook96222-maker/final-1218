import { firebaseConfig } from "./firebase-config.js?v=google-auth-v1";

const FIREBASE_SDK_BASE = "https://www.gstatic.com/firebasejs/13.4.0/";

export async function createFirebaseAuthService() {
  const [appSdk, authSdk] = await Promise.all([
    import(FIREBASE_SDK_BASE + "firebase-app.js"),
    import(FIREBASE_SDK_BASE + "firebase-auth.js")
  ]);
  const app = appSdk.initializeApp(firebaseConfig);
  const auth = authSdk.getAuth(app);
  const provider = new authSdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  async function signInWithGoogle() {
    try {
      return await authSdk.signInWithPopup(auth, provider);
    } catch (error) {
      if (error.code === "auth/popup-blocked" || error.code === "auth/operation-not-supported-in-this-environment") {
        await authSdk.signInWithRedirect(auth, provider);
        return null;
      }
      throw error;
    }
  }

  return {
    onAuthStateChanged: function(callback) { return authSdk.onAuthStateChanged(auth, callback); },
    completeRedirect: function() { return authSdk.getRedirectResult(auth); },
    signInWithGoogle,
    signOut: function() { return authSdk.signOut(auth); }
  };
}

export function getFirebaseAuthErrorMessage(error) {
  const messages = {
    "auth/unauthorized-domain": "這個網站網域尚未加入 Firebase 授權清單。",
    "auth/popup-closed-by-user": "Google 登入視窗已關閉，請再試一次。",
    "auth/popup-blocked": "瀏覽器封鎖了登入視窗，請允許彈出視窗後重試。",
    "auth/network-request-failed": "網路連線失敗，請檢查網路後重試。",
    "auth/operation-not-allowed": "Firebase 尚未啟用 Google 登入。",
    "auth/operation-not-supported-in-this-environment": "這個瀏覽器無法開啟登入視窗，正在改用重新導向登入。",
    "auth/cancelled-popup-request": "另一個 Google 登入視窗已開啟。",
    "auth/account-exists-with-different-credential": "這個電子郵件已使用其他登入方式，請使用原本的登入方式。"
  };
  return messages[error && error.code] || "Google 登入暫時無法完成，請稍後重試。";
}
