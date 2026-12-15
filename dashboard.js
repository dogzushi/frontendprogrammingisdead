import { auth, db, onAuthStateChanged, signOut, doc, getDoc } from "./firebase.js";

// Bouncer check: not logged in → back to the login page
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  const snap = await getDoc(doc(db, "users", user.uid));
  const name = snap.exists() ? snap.data().name : user.email;
  document.getElementById("user-name").textContent = "Hi, " + name;
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "index.html";
});