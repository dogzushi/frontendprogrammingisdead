import {
  auth, db, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  onAuthStateChanged, doc, setDoc, serverTimestamp
} from "./firebase.js";

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const message = document.getElementById("message");

// Switch between the login and register forms
document.getElementById("show-register").addEventListener("click", (e) => {
  e.preventDefault();
  loginForm.classList.add("hidden");
  registerForm.classList.remove("hidden");
  message.textContent = "";
});
document.getElementById("show-login").addEventListener("click", (e) => {
  e.preventDefault();
  registerForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
  message.textContent = "";
});

// If someone is already logged in, send them to the dashboard.
// Paused while we're busy so the loading bar can finish.
let busy = false;
onAuthStateChanged(auth, (user) => {
  if (user && !busy) {
    window.location.href = "dashboard.html";
  }
});

// ---- Loading bar helpers ----
function startLoading(button, text) {
  button.dataset.label = button.textContent; // remember original text
  button.textContent = text;
  button.disabled = true;
  button.classList.add("loading");
}

function stopLoading(button) {
  button.textContent = button.dataset.label;
  button.disabled = false;
  button.classList.remove("loading", "done");
}

async function finishAndGo(button) {
  button.classList.add("done");                       // fill to 100%
  await new Promise((r) => setTimeout(r, 300));       // let it show
  window.location.href = "dashboard.html";
}

// REGISTER
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = registerForm.querySelector("button");
  const name = document.getElementById("reg-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;

  message.textContent = "";
  busy = true;
  startLoading(button, "Creating account...");
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    // Save the profile card (NOT the password) in Firestore
    await setDoc(doc(db, "users", cred.user.uid), {
      name: name,
      email: email,
      role: "student",
      createdAt: serverTimestamp()
    });
    await finishAndGo(button);
  } catch (err) {
    busy = false;
    stopLoading(button);
    message.textContent = friendlyError(err.code);
  }
});

// LOGIN
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = loginForm.querySelector("button");
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  message.textContent = "";
  busy = true;
  startLoading(button, "Logging in...");
  try {
    await signInWithEmailAndPassword(auth, email, password);
    await finishAndGo(button);
  } catch (err) {
    busy = false;
    stopLoading(button);
    message.textContent = friendlyError(err.code);
  }
});

function friendlyError(code) {
  if (code === "auth/email-already-in-use") return "That email is already registered.";
  if (code === "auth/invalid-email") return "Please enter a valid email.";
  if (code === "auth/weak-password") return "Password must be at least 6 characters.";
  if (code === "auth/invalid-credential") return "Wrong email or password.";
  return "Something went wrong: " + code;
}