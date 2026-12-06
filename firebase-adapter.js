(() => {
  "use strict";

  // Firebase Web App configuration for the Due project.
  const firebaseConfig = {
    apiKey: "AIzaSyDnjn9mrYT1fIN_A6VJEJXRj5I7bnIaWn4",
    authDomain: "due-app-347f9.firebaseapp.com",
    projectId: "due-app-347f9",
    storageBucket: "due-app-347f9.firebasestorage.app",
    messagingSenderId: "595283148214",
    appId: "1:595283148214:web:66dbf6ab1b966ab658d517"
  };

  const isConfigured = !Object.values(firebaseConfig).some((value) => String(value).includes("YOUR_"));

  let app;
  let auth;
  let db;

  const ready = (async () => {
    if (!isConfigured) return null;

    try {
      const [{ initializeApp }, authModule, firestoreModule] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js")
      ]);

      app = initializeApp(firebaseConfig);
      auth = authModule.getAuth(app);
      db = firestoreModule.getFirestore(app);

      return { authModule, firestoreModule };
    } catch (error) {
      console.error("Could not initialize Firebase.", error);
      return null;
    }
  })();

  async function signUp({ name, email, password }) {
    const modules = await ready;
    if (!modules) throw new Error("Firebase is not configured yet.");
    const { createUserWithEmailAndPassword, updateProfile } = modules.authModule;
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    return credential.user;
  }

  async function signIn({ email, password }) {
    const modules = await ready;
    if (!modules) throw new Error("Firebase is not configured yet.");
    const { signInWithEmailAndPassword } = modules.authModule;
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
  }

  async function signOut() {
    const modules = await ready;
    if (!modules) return;
    await modules.authModule.signOut(auth);
  }

  async function loadPlanner() {
    const modules = await ready;
    if (!modules || !auth.currentUser) return null;
    const { getDoc, doc } = modules.firestoreModule;
    const snapshot = await getDoc(doc(db, "users", auth.currentUser.uid, "app", "planner"));
    return snapshot.exists() ? snapshot.data().data : null;
  }

  async function savePlanner(data) {
    const modules = await ready;
    if (!modules || !auth.currentUser) return false;
    const { setDoc, serverTimestamp, doc } = modules.firestoreModule;
    await setDoc(doc(db, "users", auth.currentUser.uid, "app", "planner"), {
      data,
      updatedAt: serverTimestamp()
    });
    return true;
  }

  async function clearPlanner() {
    return savePlanner({ tasks: [], notes: [] });
  }

  async function onAuthStateChanged(callback) {
    const modules = await ready;
    if (!modules) return () => {};
    return modules.authModule.onAuthStateChanged(auth, callback);
  }

  async function getCurrentUser() {
    await ready;
    return auth?.currentUser || null;
  }

  window.DueFirebase = {
    configured: isConfigured,
    ready,
    signUp,
    signIn,
    signOut,
    loadPlanner,
    savePlanner,
    clearPlanner,
    onAuthStateChanged,
    getCurrentUser
  };
})();
