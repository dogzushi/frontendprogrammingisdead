// Shared button loading bar (styles live in theme.css)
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