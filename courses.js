import {
  db, collection, getDocs, addDoc, doc, updateDoc, deleteDoc,
  query, where, serverTimestamp
} from "./firebase.js";
import { initPage, esc } from "./nav.js";
import { startLoading, stopLoading } from "./ui.js";

const { user, profile } = await initPage("courses");
const isAdmin = profile.role === "admin";
const isStaff = isAdmin || profile.role === "instructor";

const loading = document.getElementById("loading");
const listEl = document.getElementById("course-list");
const searchEl = document.getElementById("search");
const dialog = document.getElementById("course-dialog");
const form = document.getElementById("course-form");
const formTitle = document.getElementById("form-title");
const formMsg = document.getElementById("form-msg");
const saveBtn = document.getElementById("save-btn");
const instructorSelect = document.getElementById("f-instructor");

let courses = [];
let instructors = [];   // admin only: people who can teach
let editingId = null;   // null = creating, otherwise the course being edited

// Can this person edit/delete this course? (The security rules check this too.)
function canManage(c) {
  return isAdmin || (profile.role === "instructor" && c.instructorId === user.uid);
}

// ---------- Load ----------
async function loadCourses() {
  const snap = await getDocs(collection(db, "courses"));
  courses = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  courses.sort((a, b) => (a.code || "").localeCompare(b.code || ""));
  render();
}

async function loadInstructors() {
  const snap = await getDocs(collection(db, "users"));
  instructors = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((u) => u.role === "instructor" || u.id === user.uid);
  instructorSelect.innerHTML = instructors
    .map((u) => `<option value="${u.id}">${esc(u.name)}${u.id === user.uid ? " (you)" : ""}</option>`)
    .join("");
}

// ---------- Draw the cards ----------
function render() {
  const term = searchEl.value.trim().toLowerCase();
  const shown = courses.filter((c) =>
    [c.name, c.code, c.instructorName].join(" ").toLowerCase().includes(term)
  );

  if (shown.length === 0) {
    listEl.innerHTML = `<p class="text-muted">${courses.length === 0 ? "No courses yet." : "No courses match your search."}</p>`;
    return;
  }

  listEl.innerHTML = shown.map((c) => `
    <div class="flex flex-col bg-surface border border-line rounded-2xl p-6 transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/20">
      <p class="text-xs font-bold tracking-wide text-accent">${esc(c.code)}</p>
      <a href="course.html?id=${encodeURIComponent(c.id)}"
        class="mt-1 font-slab font-bold text-xl text-ink hover:underline underline-offset-4">${esc(c.name)}</a>
      <p class="mt-1 text-sm text-muted">${esc(c.instructorName)}</p>
      <p class="mt-3 flex-1 text-sm line-clamp-3">${esc(c.description)}</p>
      <div class="mt-5 flex flex-wrap gap-2">
        <a href="course.html?id=${encodeURIComponent(c.id)}"
          class="cursor-pointer rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:opacity-90">Open</a>
        ${canManage(c) ? `
          <button data-edit="${c.id}" class="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:bg-page">Edit</button>
          <button data-delete="${c.id}" class="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-error transition hover:bg-page">Delete</button>
        ` : ""}
      </div>
    </div>`).join("");
}

searchEl.addEventListener("input", render);

// Edit / Delete buttons (one listener for all cards)
listEl.addEventListener("click", (e) => {
  const editBtn = e.target.closest("[data-edit]");
  const deleteBtn = e.target.closest("[data-delete]");
  if (editBtn) openForm(courses.find((c) => c.id === editBtn.dataset.edit));
  if (deleteBtn) deleteCourse(deleteBtn.dataset.delete);
});

// ---------- The pop-up form ----------
function openForm(course) {
  editingId = course ? course.id : null;
  formTitle.textContent = course ? "Edit course" : "New course";
  saveBtn.textContent = course ? "Save changes" : "Create course";
  document.getElementById("f-name").value = course ? course.name : "";
  document.getElementById("f-code").value = course ? course.code : "";
  document.getElementById("f-desc").value = course ? course.description : "";
  if (isAdmin) {
    instructorSelect.value = course ? course.instructorId : user.uid;
    if (instructorSelect.value === "") instructorSelect.value = user.uid; // old instructor no longer listed
  }
  formMsg.textContent = "";
  dialog.showModal();
}

document.getElementById("new-course-btn").addEventListener("click", () => openForm(null));
document.getElementById("cancel-btn").addEventListener("click", () => dialog.close());
// Clicking the dark area outside the box closes it
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("f-name").value.trim();
  const code = document.getElementById("f-code").value.trim().toUpperCase();
  const description = document.getElementById("f-desc").value.trim();

  // No two courses with the same code
  const clash = courses.find((c) => (c.code || "").toUpperCase() === code && c.id !== editingId);
  if (clash) {
    formMsg.textContent = "A course with code " + code + " already exists.";
    return;
  }

  let instructorId, instructorName;
  if (isAdmin) {
    instructorId = instructorSelect.value;
    instructorName = instructors.find((u) => u.id === instructorId).name;
  } else {
    instructorId = user.uid;
    instructorName = profile.name;
  }

  const data = { name, code, description, instructorId, instructorName };

  formMsg.textContent = "";
  startLoading(saveBtn, "Saving...");
  try {
    if (editingId) {
      await updateDoc(doc(db, "courses", editingId), data);
    } else {
      await addDoc(collection(db, "courses"), { ...data, createdAt: serverTimestamp() });
    }
    dialog.close();
    await loadCourses();
  } catch (err) {
    formMsg.textContent = "Couldn't save: " + (err.code || err.message);
  } finally {
    stopLoading(saveBtn);
  }
});

// ---------- Delete ----------
async function deleteCourse(id) {
  const c = courses.find((x) => x.id === id);
  if (!confirm(`Delete ${c.code} – ${c.name}?\nIts assignments will be deleted too.`)) return;
  try {
    // Assignments FIRST: the rules check the course still exists when deleting them
    const aSnap = await getDocs(query(collection(db, "assignments"), where("courseId", "==", id)));
    for (const a of aSnap.docs) {
      await deleteDoc(a.ref);
    }
    await deleteDoc(doc(db, "courses", id));
    await loadCourses();
  } catch (err) {
    alert("Couldn't delete: " + (err.code || err.message));
  }
}

// ---------- Start ----------
try {
  if (isStaff) document.getElementById("new-course-btn").classList.remove("hidden");
  if (isAdmin) {
    await loadInstructors();
    document.getElementById("instructor-select-wrap").classList.remove("hidden");
  } else if (isStaff) {
    const fixed = document.getElementById("instructor-fixed");
    fixed.textContent = "Instructor: " + profile.name;
    fixed.classList.remove("hidden");
  }

  await loadCourses();
  loading.classList.add("hidden");
  document.getElementById("content").classList.remove("hidden");

  // Came from the dashboard's "+ New course" button? Open the form.
  if (isStaff && new URLSearchParams(location.search).get("new")) {
    history.replaceState(null, "", "courses.html");
    openForm(null);
  }
} catch (err) {
  loading.classList.remove("animate-pulse");
  loading.textContent = "Couldn't load courses: " + (err.code || err.message);
}