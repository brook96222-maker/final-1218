import { getFirebaseCore } from "./firebase-core.js?v=final-firebase-core-1";
import { firebaseConfig } from "./firebase-config.js?v=final-project-3-line-login";

export async function createFirebaseAuthService() {
  const { app, authSdk } = await getFirebaseCore();
  const auth = authSdk.getAuth(app);
  const googleProvider = new authSdk.GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: "select_account" });
  const lineProvider = new authSdk.OAuthProvider("oidc.line");
  lineProvider.addScope("profile");
  const lineEnabled = firebaseConfig.lineLoginEnabled === true;

  async function signInWithProvider(provider) {
    // Redirect sign-in relies on sessionStorage surviving a round trip through
    // authDomain. iOS in-app browsers often partition that storage, producing
    // Firebase's "missing initial state" error. Keep the flow in a popup and
    // show a browser-specific recovery message if popups are unavailable.
    return authSdk.signInWithPopup(auth, provider);
  }

  return {
    onAuthStateChanged: function(callback) { return authSdk.onAuthStateChanged(auth, callback); },
    completeRedirect: function() { return authSdk.getRedirectResult(auth); },
    lineEnabled,
    signInWithGoogle: function() { return signInWithProvider(googleProvider); },
    signInWithLine: function() {
      if (!lineEnabled) {
        return Promise.reject(Object.assign(new Error("LINE 登入尚未完成 Firebase 設定。"), { code: "auth/line-provider-unavailable" }));
      }
      return signInWithProvider(lineProvider);
    },
    signOut: function() { return authSdk.signOut(auth); }
  };
}

export function getFirebaseAuthErrorMessage(error, providerName = "Google") {
  if (error && error.code === "auth/unauthorized-domain") {
    const hostname = globalThis.location && globalThis.location.hostname ? globalThis.location.hostname : "目前網站";
    return "目前網域「" + hostname + "」尚未加入 Firebase 授權網域。請在 Firebase Authentication 設定中加入此網域。";
  }
  const messages = {
    "auth/popup-closed-by-user": providerName + "登入視窗已關閉，請再試一次。",
    "auth/popup-blocked": "瀏覽器封鎖了登入視窗。請改用 Safari 或 Chrome 開啟網站，再重新登入。",
    "auth/network-request-failed": "網路連線失敗，請檢查網路後重試。",
    "auth/operation-not-allowed": "Firebase 尚未啟用" + providerName + "登入。",
    "auth/operation-not-supported-in-this-environment": "這個瀏覽器不支援安全登入視窗。請改用 Safari 或 Chrome 開啟網站，再重新登入。",
    "auth/missing-initial-state": "這個瀏覽器中斷了登入驗證。請回到網站，改用 Safari 或 Chrome 重新登入。",
    "auth/initial-state-missing": "登入驗證狀態已遺失。請關閉登入頁，回到花惹發並用 Safari 或 Chrome 重新登入。",
    "auth/cancelled-popup-request": "另一個登入視窗已開啟。",
    "auth/account-exists-with-different-credential": "這個電子郵件已使用另一種登入方式，請先用原本方式登入。",
    "auth/line-provider-unavailable": "LINE 登入目前尚未開放，請先使用 Google 帳號登入。",
    "auth/invalid-oauth-provider": "Firebase 的" + providerName + "登入設定不完整，請檢查 OIDC 提供者設定。",
    "auth/invalid-credential": providerName + "登入憑證無效，請再試一次。"
  };
  return messages[error && error.code] || providerName + "登入暫時無法完成，請稍後重試。";
}
