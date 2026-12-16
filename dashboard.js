import { db, collection, getDocs } from "./firebase.js";
import { initPage, esc } from "./nav.js";

const { user, profile } = await initPage("dashboard");
const loading = document.getElementById("loading");

try {
  // ---- Greeting ----
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  document.getElementById("greeting").textContent = hello + ", " + profile.name.split(" ")[0];

  // Instructors and admins get the "+ New course" button
  if (profile.role === "admin" || profile.role === "instructor") {
    document.getElementById("new-course-btn").classList.remove("hidden");
  }

  // ---- Load courses + assignments from Firestore ----
  const [courseSnap, assignSnap] = await Promise.all([
    getDocs(collection(db, "courses")),
    getDocs(collection(db, "assignments"))
  ]);
  const courses = courseSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const assignments = assignSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const courseById = {};
  courses.forEach((c) => (courseById[c.id] = c));

  // This person's completed assignments
  const doneSnap = await getDocs(collection(db, "users", user.uid, "completed"));
  const done = new Set(doneSnap.docs.map((d) => d.id));

  // ---- Stats depend on role ----
  let stats;
  if (profile.role === "admin") {
    const userSnap = await getDocs(collection(db, "users"));
    stats = [["Users", userSnap.size], ["Courses", courses.length], ["Assignments", assignments.length]];
  } else if (profile.role === "instructor") {
    const myCourseIds = courses.filter((c) => c.instructorId === user.uid).map((c) => c.id);
    const myAssignments = assignments.filter((a) => myCourseIds.includes(a.courseId));
    stats = [["My courses", myCourseIds.length], ["Assignments posted", myAssignments.length], ["All courses", courses.length]];
  } else {
    const completedCount = assignments.filter((a) => done.has(a.id)).length;
    stats = [["Courses", courses.length], ["Pending", assignments.length - completedCount], ["Completed", completedCount]];
  }

  document.getElementById("stats").innerHTML = stats.map(([label, value]) => `
    <div class="bg-surface border border-line rounded-2xl p-6">
      <p class="text-sm font-semibold text-muted">${label}</p>
      <p class="mt-2 font-slab font-bold text-4xl text-ink">${value}</p>
    </div>`).join("");

  // ---- Course cards ----
  document.getElementById("course-list").innerHTML = courses.length === 0
    ? `<p class="text-muted">No courses yet.</p>`
    : courses.map((c) => `
      <a href="course.html?id=${encodeURIComponent(c.id)}"
        class="block bg-surface border border-line rounded-2xl p-6 transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/20">
        <p class="text-xs font-bold tracking-wide text-accent">${esc(c.code)}</p>
        <h3 class="mt-1 font-slab font-bold text-xl text-ink">${esc(c.name)}</h3>
        <p class="mt-2 text-sm text-muted">${esc(c.instructorName)}</p>
      </a>`).join("");

  // ---- Upcoming: future deadlines, not done yet, nearest first ----
  const now = new Date();
  const upcoming = assignments
    .filter((a) => a.deadline && a.deadline.toDate() >= now && !done.has(a.id))
    .sort((a, b) => a.deadline.toDate() - b.deadline.toDate())
    .slice(0, 5);

  document.getElementById("upcoming").innerHTML = upcoming.length === 0
    ? `<li class="text-muted">Nothing due. Nice.</li>`
    : upcoming.map((a) => `
      <li class="bg-surface border border-line rounded-xl p-4">
        <p class="font-semibold text-ink">${esc(a.title)}</p>
        <p class="text-sm text-muted">${esc(courseById[a.courseId] ? courseById[a.courseId].code : "")}</p>
        <p class="mt-1 text-xs font-bold text-accent">${dueLabel(a.deadline.toDate())}</p>
      </li>`).join("");

  loading.classList.add("hidden");
  document.getElementById("content").classList.remove("hidden");
} catch (err) {
  loading.classList.remove("animate-pulse");
  loading.textContent = "Couldn't load the dashboard: " + (err.code || err.message);
}

// "Due today", "Due tomorrow", "Due in 3 days" (compares calendar days)
function dueLabel(date) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(date); day.setHours(0, 0, 0, 0);
  const days = Math.round((day - today) / 86400000);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return "Due in " + days + " days";
}