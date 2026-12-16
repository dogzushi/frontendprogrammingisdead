import { auth, db, onAuthStateChanged, signOut, doc, getDoc } from "./firebase.js";

// Makes user-typed text safe to put inside HTML (stops code injection)
export function esc(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

const LINKS = [
  { id: "dashboard",   label: "Dashboard",   href: "dashboard.html" },
  { id: "courses",     label: "Courses",     href: "courses.html" },
  { id: "assignments", label: "Assignments", href: "assignments.html" },
  { id: "admin",       label: "Users",       href: "admin.html", adminOnly: true }
];

// Checks login, loads the profile, draws the top bar.
// Gives back { user, profile } once ready.
export function initPage(activePage) {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.href = "index.html";
        return;
      }
      const snap = await getDoc(doc(db, "users", user.uid));
      const profile = snap.exists() ? snap.data() : { name: user.email, role: "student" };
      renderNav(activePage, profile);
      resolve({ user, profile });
    });
  });
}

function renderNav(activePage, profile) {
  const links = LINKS
    .filter((l) => !l.adminOnly || profile.role === "admin")
    .map((l) => {
      const active = l.id === activePage;
      return `<a href="${l.href}" class="whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-semibold transition ${
        active ? "bg-surface border-line text-ink" : "border-transparent text-muted hover:text-ink"
      }">${l.label}</a>`;
    })
    .join("");

  document.getElementById("nav").innerHTML = `
    <header class="border-b border-line">
      <div class="max-w-6xl mx-auto px-6 md:px-12 py-4 flex flex-wrap items-center justify-between gap-4">
        <a href="dashboard.html" class="font-slab font-bold text-xl text-ink">ITU LMS</a>

        <nav class="order-3 md:order-none w-full md:w-auto flex gap-1 overflow-x-auto">${links}</nav>

        <div class="flex items-center gap-3">
          <span class="hidden sm:inline text-sm text-ink font-semibold">${esc(profile.name)}</span>
          <span class="rounded-full border border-line px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-accent">${esc(profile.role)}</span>
          <button onclick="toggleTheme()" aria-label="Toggle dark mode"
            class="cursor-pointer rounded-full border border-line p-2 text-ink transition hover:bg-surface">
            <svg class="w-4 h-4 dark:hidden" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
            <svg class="w-4 h-4 hidden dark:block" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/></svg>
          </button>
          <button id="logout-btn"
            class="cursor-pointer rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition hover:bg-surface">Log out</button>
        </div>
      </div>
    </header>`;

  document.getElementById("logout-btn").addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "index.html";
  });
}