// Vanilla option wheel: scroll, drag, arrow keys or click to pick an item.
// optionWheel(el, items, { selected, side, fontSize(px), spacing, tilt, blur, fade, minOpacity, smoothing(ms), inset(px), grow (extra scale at center), loop, onChange })
function optionWheel(root, items, o = {}) {
  const { selected = 0, side = "left", fontSize = 48, spacing = 1.4, curve = 1, tilt = 6, blur = 2, fade = 0.25,
    minOpacity = 0.05, grow = 0, smoothing = 200, inset = 80, loop = false, onChange } = o;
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
      s.filter = blur ? `blur(${(a * blur).toFixed(1)}px)` : "";
      s.setProperty("--p", Math.max(0, 1 - a).toFixed(3));
    }
    raf = done ? 0 : requestAnimationFrame(frame);
  }

  function set(v, snap) {
    if (!loop) v = Math.min(Math.max(v, 0), n - 1);
    if (snap) v = Math.round(v);
    target = v;
    const i = ((Math.floor(v + 1e-6) % n) + n) % n; // floor: 20.75 is still item 20
    if (i !== sel) {
      els[sel].removeAttribute("aria-selected");
      sel = i;
      onChange?.(i, items[i]);
    }
    els[sel].setAttribute("aria-selected", "true");
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  root.addEventListener("wheel", e => {
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
    set(target + Math.max(-1, Math.min(1, d / rowH)), false);
    clearTimeout(timer);
    timer = setTimeout(() => set(target, true), 140);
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
  return { set: (v, snap = true) => set(v, snap) };
}
