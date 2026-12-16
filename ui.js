// ---------- Button loading bar (styles live in theme.css) ----------
export function startLoading(button, text) {
  button.dataset.label = button.textContent;
  button.textContent = text;
  button.disabled = true;
  button.classList.add("loading");
}

export function stopLoading(button) {
  if (button.dataset.label) button.textContent = button.dataset.label;
  button.disabled = false;
  button.classList.remove("loading", "done");
}

// ---------- Dates ----------
// "Overdue", "Due today", "Due tomorrow", "Due in 3 days"
export function dueLabel(date) {
  if (date < new Date()) return "Overdue";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(date); day.setHours(0, 0, 0, 0);
  const days = Math.round((day - today) / 86400000);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return "Due in " + days + " days";
}

// "Sat, 20 Dec 2026, 11:59 pm"
export function formatDate(date) {
  return date.toLocaleString("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit"
  });
}

// Date -> "2026-12-20T23:59" (the format a datetime-local input needs)
export function toInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}