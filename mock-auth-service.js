const SESSION_KEY = "huarefa-mock-auth-session-v1";

const DEMO_USER = Object.freeze({
  uid: "demo-user",
  displayName: "Brook",
  email: "brook@example.test",
  provider: "mock"
});

export function createMockAuthService(storage = globalThis.localStorage) {
  let memoryState = null;

  function readState() {
    if (!storage) return memoryState;
    try {
      const raw = storage.getItem(SESSION_KEY);
      return raw === null ? null : JSON.parse(raw);
    } catch (error) {
      return memoryState;
    }
  }

  function getCurrentUser() {
    const state = readState();
    if (state && state.signedOut) return null;
    if (state && state.uid) return { ...DEMO_USER, ...state, provider: "mock" };
    return { ...DEMO_USER };
  }

  function signInWithGoogleSimulation() {
    memoryState = { ...DEMO_USER };
    if (storage) {
      try { storage.setItem(SESSION_KEY, JSON.stringify(DEMO_USER)); }
      catch (error) { /* The preview remains usable in memory if storage is blocked. */ }
    }
    return { ...DEMO_USER };
  }

  function signOut() {
    memoryState = { signedOut: true };
    if (storage) {
      try { storage.setItem(SESSION_KEY, JSON.stringify({ signedOut: true })); }
      catch (error) { return false; }
    }
    return true;
  }

  return { getCurrentUser, signInWithGoogleSimulation, signOut };
}

export { DEMO_USER };
