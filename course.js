import {
  db, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  collection, getDocs, query, where, serverTimestamp
} from "./firebase.js";
import { initPage, esc } from "./nav.js";
import { startLoading, stopLoading, dueLabel, formatDate, toInputValue } from "./ui.js";

const { user, profile } = await initPage("courses");
const courseId = new URLSearchParams(location.search).get("id");
const isStudent = profile.role === "student";

const loading = document.getElementById("loading");
const listEl = document.getElementById("assignment-list");
const dialog = document.getElementById("assignment-dialog");
const form = document.getElementById("assignment-form");
const formTitle = document.getElementById("form-title");
const formMsg = document.getElementById("form-msg");
const saveBtn = document.getElementById("save-btn");

let course = null;
let assignments = [];
let done = new Set();     // ids of assignments this user completed
let canManage = false;    // admin, or this course's instructor
let editingId = null;

// ---------- Load assignments for this course ----------
async function loadAssignments() {
  const snap = await getDocs(query(collection(db, "assignments"), where("courseId", "==", courseId)));
  assignments = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  assignments.sort((a, b) => a.deadline.toDate() - b.deadline.toDate()); // nearest first
  render();
}

// ---------- Draw ----------
function render() {
  // Progress bar (students only)
  const progressWrap = document.getElementById("progress-wrap");
  if (isStudent && assignments.length > 0) {
    const n = assignments.filter((a) => done.has(a.id)).length;
    document.getElementById("progress-text").textContent = `${n} of ${assignments.length} completed`;
    document.getElementById("progress-bar").style.width = (n / assignments.length) * 100 + "%";
    progressWrap.classList.remove("hidden");
  } else {
    progressWrap.classList.add("hidden");
  }

  if (assignments.length === 0) {
    listEl.innerHTML = `<li class="text-muted">No assignments yet.</li>`;
    return;
  }

  listEl.innerHTML = assignments.map((a) => {
    const due = a.deadline.toDate();
    const isDone = done.has(a.id);
    const status = isDone ? "Completed" : dueLabel(due);
    const statusColor = isDone ? "text-muted" : status === "Overdue" ? "text-error" : "text-accent";

    return `
      <li class="flex gap-4 bg-surface border border-line rounded-2xl p-5">
        ${isStudent ? `
          <input type="checkbox" data-done="${a.id}" ${isDone ? "checked" : ""} aria-label="Mark as completed"
            class="mt-1.5 size-5 shrink-0 cursor-pointer accent-accent">` : ""}
        <div class="flex-1 min-w-0">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h3 class="font-slab font-bold text-xl ${isDone ? "line-through text-muted" : "text-ink"}">${esc(a.title)}</h3>
            <span class="text-xs font-bold uppercase tracking-wide ${statusColor}">${status}</span>
          </div>
          <p class="mt-1 text-sm text-muted">Due ${formatDate(due)}</p>
          <p class="mt-3 text-sm leading-relaxed whitespace-pre-line">${esc(a.description)}</p>
          ${canManage ? `
            <div class="mt-4 flex gap-2">
              <button data-edit="${a.id}" class="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:bg-page">Edit</button>
              <button data-delete="${a.id}" class="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-error transition hover:bg-page">Delete</button>
            </div>` : ""}
        </div>
      </li>`;
  }).join("");
}

// ---------- Tick / untick (students) ----------
listEl.addEventListener("change", async (e) => {
  const box = e.target.closest("[data-done]");
  if (!box) return;
  const id = box.dataset.done;
  const ref = doc(db, "users", user.uid, "completed", id);
  box.disabled = true;
  try {
    if (box.checked) {
      await setDoc(ref, { completedAt: serverTimestamp() });
      done.add(id);
    } else {
      await deleteDoc(ref);
      done.delete(id);
    }
  } catch (err) {
    alert("Couldn't update: " + (err.code || err.message));
  }
  render(); // redraw (also undoes the tick if saving failed)
});

// ---------- Edit / Delete buttons ----------
listEl.addEventListener("click", async (e) => {
  const editBtn = e.target.closest("[data-edit]");
  const deleteBtn = e.target.closest("[data-delete]");

  if (editBtn) openForm(assignments.find((a) => a.id === editBtn.dataset.edit));

  if (deleteBtn) {
    const a = assignments.find((x) => x.id === deleteBtn.dataset.delete);
    if (!confirm(`Delete "${a.title}"?`)) return;
    try {
      await deleteDoc(doc(db, "assignments", a.id));
      await loadAssignments();
    } catch (err) {
      alert("Couldn't delete: " + (err.code || err.message));
    }
  }
});

// ---------- Pop-up form ----------
function openForm(a) {
  editingId = a ? a.id : null;
  formTitle.textContent = a ? "Edit assignment" : "New assignment";
  saveBtn.textContent = a ? "Save changes" : "Post assignment";
  document.getElementById("f-title").value = a ? a.title : "";
  document.getElementById("f-desc").value = a ? a.description : "";
  document.getElementById("f-deadline").value = a ? toInputValue(a.deadline.toDate()) : "";
  formMsg.textContent = "";
  dialog.showModal();
}

document.getElementById("new-assignment-btn").addEventListener("click", () => openForm(null));
document.getElementById("cancel-btn").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("f-title").value.trim();
  const description = document.getElementById("f-desc").value.trim();
  const deadline = new Date(document.getElementById("f-deadline").value); // local time

  if (!editingId && deadline < new Date()) {
    formMsg.textContent = "The deadline must be in the future.";
    return;
  }

  const data = { title, description, deadline }; // Firestore saves a Date as a Timestamp

  formMsg.textContent = "";
  startLoading(saveBtn, "Saving...");
  try {
    if (editingId) {
      await updateDoc(doc(db, "assignments", editingId), data);
    } else {
      await addDoc(collection(db, "assignments"), {
        ...data, courseId, createdBy: user.uid, createdAt: serverTimestamp()
      });
    }
    dialog.close();
    await loadAssignments();
  } catch (err) {
    formMsg.textContent = "Couldn't save: " + (err.code || err.message);
  } finally {
    stopLoading(saveBtn);
  }
});

// ---------- Start ----------
try {
  if (!courseId) throw new Error("No course selected.");

  const snap = await getDoc(doc(db, "courses", courseId));
  if (!snap.exists()) throw new Error("This course doesn't exist (it may have been deleted).");
  course = { id: snap.id, ...snap.data() };

  canManage = profile.role === "admin" ||
              (profile.role === "instructor" && course.instructorId === user.uid);

  document.title = "ITU LMS – " + course.code;
  document.getElementById("c-code").textContent = course.code;
  document.getElementById("c-name").textContent = course.name;
  document.getElementById("c-instructor").textContent = "Instructor: " + course.instructorName;
  document.getElementById("c-desc").textContent = course.description;
  if (canManage) document.getElementById("new-assignment-btn").classList.remove("hidden");

  const doneSnap = await getDocs(collection(db, "users", user.uid, "completed"));
  done = new Set(doneSnap.docs.map((d) => d.id));

  await loadAssignments();
  loading.classList.add("hidden");
  document.getElementById("content").classList.remove("hidden");
} catch (err) {
  loading.classList.remove("animate-pulse");
  loading.textContent = "Couldn't load this course: " + (err.code || err.message);
}