// Vanilla option wheel: scroll, drag, arrow keys or click to pick an item.
// optionWheel(el, items, { selected, side, fontSize(px), spacing, tilt, blur, fade, minOpacity, smoothing(ms), inset(px), grow (extra scale at center), loop, onChange })
function optionWheel(root, items, o = {}) {
  const { selected = 0, side = "left", fontSize = 48, spacing = 1.4, curve = 1, tilt = 6, blur = 2, fade = 0.25,
    minOpacity = 0.05, grow = 0, smoothing = 220, inset = 80, loop = false, onChange } = o;
  const n = items.length, rowH = fontSize * spacing, mirror = side === "right" ? -1 : 1;
  const tr = tilt * Math.PI / 180, R = tr > 5e-4 ? rowH / tr : 0;
  let pos = selected, target = selected, sel = selected, raf = 0, last = 0, timer, drag = null, moved = false;

  root.className += " ow";
  root.tabIndex = 0;
  root.setAttribute("role", "listbox");
  root.style.cssText += `--ow-fs:${fontSize}px;--ow-inset:${inset}px`;
  const els = items.map((label, i) => {
    const el = document.createElement("div");
    el.className = "ow-item " + side;
    el.setAttribute("role", "option");
    el.innerHTML = '<i class="ow-dot"></i><span></span>';
    el.lastChild.textContent = label;
    el.onclick = () => {
      if (moved) return;
      let d = i - (((target % n) + n) % n);
      if (loop) d -= n * Math.round(d / n);
      set(target + d, true);
    };
    return el;
  });
  root.replaceChildren(...els);

  function frame(now) {
    const k = 1 - Math.exp(-Math.min((now - last) / 1000, 0.05) / (Math.max(smoothing, 1) / 1000));
    last = now;
    pos += (target - pos) * k;
    const done = Math.abs(target - pos) < 1e-3;
    if (done) pos = target;
    for (let i = 0; i < n; i++) {
      let d = i - pos;
      if (loop) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; }
      const a = Math.abs(d), s = els[i].style;
      let x = 0, y = d * rowH, r = 0;
      if (R) {
        const ang = Math.max(-1.5708, Math.min(1.5708, d * tr));
        y = R * Math.sin(ang); x = -mirror * R * (1 - Math.cos(ang)) * curve; r = mirror * ang * 57.2958;
      }
      s.transform = `translate(${x.toFixed(1)}px,calc(${y.toFixed(1)}px - 50%)) rotate(${r.toFixed(2)}deg) scale(${(1 + grow * Math.max(0, 1 - a)).toFixed(3)})`;
      s.opacity = Math.max(minOpacity, 1 - a * fade);
      if (blur) s.filter = `blur(${(a * blur).toFixed(1)}px)`;
      s.setProperty("--p", Math.max(0, 1 - a).toFixed(3));
    }
    raf = done ? 0 : requestAnimationFrame(frame);
  }

  function set(v, snap, user = true) {
    if (!loop) v = Math.min(Math.max(v, 0), n - 1);
    if (snap) v = Math.round(v);
    target = v;
    const i = ((Math.floor(v + 1e-6) % n) + n) % n; // floor: 20.75 is still item 20
    if (i !== sel) {
      els[sel].removeAttribute("aria-selected");
      sel = i;
      if (user) onChange?.(i, items[i]);
    }
    els[sel].setAttribute("aria-selected", "true");
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  root.addEventListener("wheel", e => {
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
    set(target + Math.max(-1, Math.min(1, d / 100)), false); // 100px of scroll per step, whatever the row size
    clearTimeout(timer);
    timer = setTimeout(() => set(target, true), 100);
  }, { passive: false });
  root.onpointerdown = e => { drag = { y: e.clientY, start: target, id: e.pointerId }; moved = false; };
  root.onpointermove = e => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (!moved && Math.abs(dy) > 4) { moved = true; root.setPointerCapture(drag.id); root.classList.add("dragging"); }
    if (moved) set(drag.start - dy / rowH, false);
  };
  root.onpointerup = root.onpointercancel = () => {
    if (!drag) return;
    drag = null;
    root.classList.remove("dragging");
    if (moved) set(target, true);
  };
  root.onkeydown = e => {
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); set(Math.round(target) + d, true); }
  };

  set(selected, true);
  return { set: (v, snap = true) => set(v, snap, false) };
}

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


// --- New tab: hour + minute dials, task for the picked time from tasks.csv ---
// GitHub API, not Pages: Pages' CDN caches ~10 min, the API sees a push within seconds.
// "no-cache" makes the browser revalidate with an ETag; 304s don't count against the 60/h rate limit.
const TASKS = "https://api.github.com/repos/aswin-om/brave-newtab/contents/tasks.csv";
const pad = n => String(n).padStart(2, "0");
const $ = id => document.getElementById(id);
let tasks = [], h, m, live = true, idle;

const toMin = t => { const [a, b = 0] = t.split(":").map(Number); return a * 60 + b; };
// All tasks in one snapping list; the one at or before the picked time is centred and dark.
const list = $("detail");
let rows = [], active, auto = false;
function render() {
  const at = h * 60 + m, i = tasks.findLastIndex(([t]) => t <= at);
  const row = rows[i];
  if (row === active) return;
  active?.classList.remove("on");
  active = row;
  if (!row) return;
  row.classList.add("on");
  auto = true; // our own scroll: don't feed it back into the dials
  row.scrollIntoView({ block: "center", behavior: "smooth" });
}
function load(text) {
  tasks = parseCSV(text).slice(1).filter(r => r[0] && r[1]).map(([t, x]) => [toMin(t), x]).sort((a, b) => a[0] - b[0]);
  rows = tasks.map(([, x]) => {
    const li = document.createElement("li");
    li.textContent = x; // the dial is the time; no second clock here
    return li;
  });
  list.replaceChildren(...rows);
  active = null;
  render();
}
// Scrolling the list picks that task's time on the dials.
list.addEventListener("scrollend", () => {
  if (auto) return void (auto = false);
  const mid = list.getBoundingClientRect().top + list.clientHeight / 2;
  const i = rows.findIndex(r => { const b = r.getBoundingClientRect(); return b.top <= mid && b.bottom >= mid; });
  if (i < 0) return;
  h = tasks[i][0] / 60 | 0; m = tasks[i][0] % 60;
  hours.set(h, true); mins.set(h % 2 * 12 + m / 5, false);
  pick();
});
// user scrolled: hold their pick for 30s, then go back to the live clock
const pick = () => { live = false; clearTimeout(idle); idle = setTimeout(() => { live = true; tick(); }, 30000); render(); };

// Concentric dials on the left: hours inside, minutes outside. Both circles share one centre,
// so each wheel's radius (rowH / tilt) minus its inset lands on the same point.
const fs = 32, rowH = fs * 2.6, base = { fontSize: fs, spacing: 2.6, blur: 0, fade: 0, minOpacity: 1, loop: true };
const rad = deg => deg * Math.PI / 180, inTilt = 20, rIn = rowH / rad(inTilt), rOut = rIn + 120;
const centre = 110 - rIn; // inner marks sit 110px in from the left edge
// 12-hour labels (12, 01 … 11 twice); h stays 0–23 underneath
const hours = optionWheel($("hours"), Array.from({ length: 24 }, (_, i) => pad(i % 12 || 12)),
  { ...base, tilt: inTilt, inset: 110, onChange: i => { h = i; pick(); } });
// 2 laps of 00–55 in 5-min steps, so the outer ring is as full as the hour ring and runs off the screen edge
const mins = optionWheel($("mins"), Array.from({ length: 24 }, (_, i) => pad(i % 12 * 5)),
  { ...base, tilt: rowH / rOut * 180 / Math.PI, inset: centre + rOut - 200, onChange: i => { m = i % 12 * 5; pick(); } });

function tick() {
  if (!live) return;
  const d = new Date();
  h = d.getHours(); m = d.getMinutes();
  hours.set(h, false);
  mins.set(h % 2 * 12 + m / 5, false); // minute dial creeps between 5-min marks
  render();
}
tick();
setInterval(tick, 60000);

let lastText;
const apply = t => { if (t !== lastText) { lastText = t; load(t); } };
try { const c = localStorage.getItem("tasks"); if (c) apply(c); } catch {}
const sync = () => fetch(TASKS, { cache: "no-cache", headers: { Accept: "application/vnd.github.raw" } })
  .then(r => r.ok ? r.text() : Promise.reject())
  .then(t => { apply(t); try { localStorage.setItem("tasks", t); } catch {} })
  .catch(() => {});
sync();
setInterval(() => document.hidden || sync(), 30000); // live: picks up /remindme pushes while open
document.addEventListener("visibilitychange", () => document.hidden || sync());
