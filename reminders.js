// Reads tasks.csv (columns: Time, Task) from GitHub Pages so the hosted page and the extension stay in sync,
// and shows the tasks for the current hour.
const SHEET = "https://aswin-om.github.io/brave-newtab/tasks.csv";
let reminders = [], shownHour = new Date().getHours();

// Minimal CSV parser: handles quoted fields with commas/quotes/newlines.
function parseCSV(text) {
  const rows = [[]]; let f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { rows.at(-1).push(f); f = ""; }
    else if (c === "\n") { rows.at(-1).push(f); f = ""; rows.push([]); }
    else if (c !== "\r") f += c;
  }
  rows.at(-1).push(f);
  return rows.filter(r => r.some(Boolean));
}

function showReminders(hour) {
  shownHour = hour;
  const detail = document.getElementById("detail");
  detail.replaceChildren(...reminders.filter(([t]) => parseInt(t) === hour).map(([, text]) => {
    const p = document.createElement("p");
    p.textContent = text;
    return p;
  }));
}

fetch(SHEET, { cache: "no-store" })
  .then(r => (r.ok ? r.text() : Promise.reject()))
  .then(text => { reminders = parseCSV(text).slice(1).filter(r => r[1]); showReminders(shownHour); })
  .catch(() => {});
