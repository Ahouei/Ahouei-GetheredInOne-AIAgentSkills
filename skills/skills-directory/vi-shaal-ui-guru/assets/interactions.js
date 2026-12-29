/*
  UI Guru interactions.js
  Small, dependency-free controllers for interactions.css. Each one keeps ARIA in step and does the
  plain thing under prefers-reduced-motion. Patterns and numbers: references/interaction-patterns.md

  import { swapText, segmented, insertRow, removeRow, scrollFade, rollNumber, undoToast,
           burst, themeReveal, streamWords, showPanel, expandCard, announce } from "./interactions.js";
*/

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

/** Polite announcement through one shared, visually hidden live region. */
export function announce(text) {
  let region = document.getElementById("ix-live");
  if (!region) {
    region = document.createElement("div");
    region.id = "ix-live";
    region.className = "sr-only";
    region.setAttribute("role", "status");
    document.body.append(region);
  }
  region.textContent = "";
  setTimeout(() => { region.textContent = text; }, 40);
}

/**
 * Morph the content of a .swap container. `next` is a string or a node. The container's width
 * eases from the old content to the new one; the old content leaves on a shorter clock.
 */
export function swapText(el, next, { say } = {}) {
  el.classList.add("swap");
  // bare text inside the container becomes a span so it can leave like any other content
  [...el.childNodes].forEach((n) => {
    if (n.nodeType === 3 && n.textContent.trim()) n.replaceWith(Object.assign(document.createElement("span"), { textContent: n.textContent }));
    else if (n.nodeType === 3) n.remove();
  });
  const current = el.querySelector(":scope > :not(.swap-out)");
  const from = el.getBoundingClientRect().width;
  const incoming = typeof next === "string" ? Object.assign(document.createElement("span"), { textContent: next }) : next;
  incoming.classList.add("swap-in");
  if (current) {
    current.classList.remove("swap-in");
    current.classList.add("swap-out");
    current.setAttribute("aria-hidden", "true");
    current.addEventListener("animationend", () => current.remove(), { once: true });
    setTimeout(() => current.remove(), reduced() ? 130 : 900); // in case no animation runs
  }
  el.append(incoming);
  // measure the new width with only the incoming content in flow
  if (current) current.style.position = "absolute";
  const to = el.getBoundingClientRect().width;
  if (current) current.style.position = "";
  el.style.width = `${from}px`;
  frame().then(() => { el.style.width = `${to}px`; });
  el.addEventListener("transitionend", () => { el.style.width = ""; }, { once: true });
  if (say) announce(say);
  return incoming;
}

/**
 * A travelling indicator for a tablist, radiogroup or nav. Items: [role=tab], [role=radio] or
 * a[aria-current]. Arrow keys move the selection for tabs and radios.
 */
export function segmented(group, { onChange, line = false } = {}) {
  const items = [...group.querySelectorAll('[role="tab"], [role="radio"], a, button')];
  let pill = group.querySelector(":scope > .seg-pill");
  if (!pill) {
    pill = document.createElement("span");
    pill.className = "seg-pill" + (line ? " is-line" : "");
    pill.setAttribute("aria-hidden", "true");
    group.prepend(pill);
  }
  const isOn = (b) => ["aria-selected", "aria-checked"].some((a) => b.getAttribute(a) === "true") || b.getAttribute("aria-current") === "page";
  const place = (b, instant) => {
    if (instant) pill.style.transition = "none";
    pill.style.setProperty("--seg-x", `${b.offsetLeft}px`);
    pill.style.setProperty("--seg-w", `${b.offsetWidth}px`);
    if (instant) { pill.offsetWidth; pill.style.transition = ""; }
  };
  const select = (b, focus) => {
    items.forEach((i) => {
      const on = i === b;
      if (i.hasAttribute("aria-selected")) i.setAttribute("aria-selected", String(on));
      if (i.hasAttribute("aria-checked")) i.setAttribute("aria-checked", String(on));
      if (i.getAttribute("role")) i.tabIndex = on ? 0 : -1;
    });
    place(b);
    if (focus) b.focus();
    onChange?.(b, items.indexOf(b));
  };
  items.forEach((b) => {
    b.addEventListener("click", () => { if (b.getAttribute("role")) select(b); else place(b); });
    b.addEventListener("keydown", (e) => {
      if (!b.getAttribute("role")) return;
      const i = items.indexOf(b);
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (e.key === "Home" || e.key === "End" || step) {
        e.preventDefault();
        const n = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + step + items.length) % items.length;
        select(items[n], true);
      }
    });
  });
  const start = items.find(isOn) || items[0];
  place(start, true);
  new ResizeObserver(() => place(items.find(isOn) || start, true)).observe(group);
  return { select: (i) => select(items[i]) };
}

/**
 * Insert a row with the grow choreography. `row` is the inner content; it is wrapped in
 * .grow-row > div. Options: before (node), sharpen (agent-log text sharpening), fresh (tint),
 * className (extra classes on the wrapper), role (e.g. "listitem" when the list is a div).
 */
export function insertRow(list, row, { before = null, sharpen = false, fresh = false, tag, className = "", role } = {}) {
  const outer = document.createElement(tag || (list.tagName === "UL" || list.tagName === "OL" ? "li" : "div"));
  outer.className = ["grow-row", sharpen && "is-sharpen", fresh && "is-fresh", className].filter(Boolean).join(" ");
  if (role) outer.setAttribute("role", role);
  const inner = document.createElement("div");
  inner.append(row);
  outer.append(inner);
  if (reduced()) { list.insertBefore(outer, before); return outer; }
  outer.dataset.state = "closed";
  list.insertBefore(outer, before);
  outer.offsetHeight; // commit the closed state before opening
  outer.dataset.state = "open";
  return outer;
}

/** Remove a .grow-row (or the row inside one): content fades, then the height closes. */
export function removeRow(el) {
  const outer = el.closest(".grow-row") || el;
  return new Promise((done) => {
    if (reduced() || !outer.classList.contains("grow-row")) { outer.remove(); return done(); }
    outer.dataset.state = "leaving";
    const end = (e) => { if (e.target === outer && e.propertyName === "grid-template-rows") { outer.remove(); done(); } };
    outer.addEventListener("transitionend", end);
    setTimeout(() => { if (outer.isConnected) { outer.remove(); done(); } }, 700);
  });
}

/** Show top/bottom fades on a .scroll-fade panel only where content is hidden. */
export function scrollFade(el) {
  const update = () => {
    const top = Math.min(1, el.scrollTop / 24);
    const rest = el.scrollHeight - el.clientHeight - el.scrollTop;
    el.style.setProperty("--fade-top", top.toFixed(3));
    el.style.setProperty("--fade-bottom", Math.min(1, rest / 24).toFixed(3));
  };
  el.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(el);
  new MutationObserver(update).observe(el, { childList: true, subtree: true });
  update();
  return update;
}

/**
 * Render `value` into a .digits element as rolling digits. Only changed digits move; the rightmost
 * moves first. Non-digits (commas, colons, signs) are static. Sets aria-label to the plain value.
 */
export function rollNumber(el, value, { stagger = 22 } = {}) {
  const text = String(value);
  el.setAttribute("aria-label", text);
  const cells = [...el.children];
  if (cells.length !== text.length || cells.some((c, i) => /\d/.test(text[i]) !== c.classList.contains("d"))) {
    el.replaceChildren(...[...text].map((ch) => {
      const c = document.createElement("span");
      c.setAttribute("aria-hidden", "true");
      if (!/\d/.test(ch)) { c.textContent = ch; return c; }
      c.className = "d";
      const strip = document.createElement("span");
      for (let n = 0; n < 10; n++) strip.append(Object.assign(document.createElement("i"), { textContent: n }));
      c.append(strip);
      return c;
    }));
  }
  const strips = [...el.children];
  let order = 0;
  for (let i = strips.length - 1; i >= 0; i--) {
    const c = strips[i];
    if (!c.classList.contains("d")) continue;
    const strip = c.firstChild;
    const n = Number(text[i]);
    if (strip.style.getPropertyValue("--n") !== String(n)) {
      strip.style.setProperty("--d-delay", `${order++ * stagger}ms`);
      strip.style.setProperty("--n", String(n));
    }
  }
}

/**
 * An undo toast inside `host`. Calls onUndo if pressed before `time` ms, onCommit otherwise.
 * The countdown pauses while the toast is hovered or focused.
 */
export function undoToast(host, message, { time = 5000, onUndo, onCommit, label = "Undo" } = {}) {
  const toast = document.createElement("div");
  toast.className = "undo";
  toast.setAttribute("role", "status");
  toast.style.setProperty("--undo-time", `${time}ms`);
  const text = Object.assign(document.createElement("span"), { textContent: message });
  const btn = Object.assign(document.createElement("button"), { type: "button", textContent: label });
  toast.append(text, btn);
  host.append(toast);
  let settled = false;
  const close = () => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), reduced() ? 0 : 200);
  };
  btn.addEventListener("click", () => { if (settled) return; settled = true; onUndo?.(); close(); });
  toast.addEventListener("animationend", (e) => {
    if (e.pseudoElement === "::after" && !settled) { settled = true; onCommit?.(); close(); }
  });
  return toast;
}

/**
 * A small particle burst from an element's centre. Use for real milestones only.
 */
export function burst(from, { count = 12, colors = ["currentColor"], spread = 70, time = 620 } = {}) {
  if (reduced()) return;
  const r = from.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    p.className = "burst-p";
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = spread * (0.6 + Math.random() * 0.5);
    p.style.left = `${cx - 3}px`;
    p.style.top = `${cy - 3}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty("--px", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--py", `${Math.sin(angle) * dist}px`);
    p.style.setProperty("--pr", `${(Math.random() - 0.5) * 360}deg`);
    p.style.setProperty("--p-time", `${time * (0.8 + Math.random() * 0.4)}ms`);
    p.addEventListener("animationend", () => p.remove(), { once: true });
    document.body.append(p);
  }
}

/**
 * Light/dark switch with a circular reveal from `origin` (an element or {x, y}). `apply` flips the
 * theme. Falls back to an instant switch without View Transitions or under reduced motion.
 */
export async function themeReveal(origin, apply, { time = 520 } = {}) {
  if (!document.startViewTransition || reduced()) { apply(); return; }
  const r = origin.getBoundingClientRect ? origin.getBoundingClientRect() : { left: origin.x, top: origin.y, width: 0, height: 0 };
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.documentElement.classList.add("vt-freeze");
  const t = document.startViewTransition(() => apply());
  try {
    await t.ready;
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: time, easing: "cubic-bezier(0.6, 0, 0.3, 1)", pseudoElement: "::view-transition-new(root)" }
    );
    await t.finished;
  } finally {
    document.documentElement.classList.remove("vt-freeze");
  }
}

/**
 * Append text to `el` in word chunks, the way a streamed reply arrives (for previews and for
 * pacing real token streams). Resolves when done; `signal` (AbortSignal) stops it.
 */
export function streamWords(el, text, { chunk = [1, 4], pace = [28, 70], signal } = {}) {
  const words = text.split(/(\s+)/);
  let i = 0;
  return new Promise((done) => {
    if (reduced()) { el.append(text); return done(); }
    const tick = () => {
      if (signal?.aborted) return done();
      const n = 2 * (chunk[0] + Math.floor(Math.random() * (chunk[1] - chunk[0] + 1)));
      el.append(words.slice(i, i + n).join(""));
      i += n;
      if (i >= words.length) return done();
      setTimeout(tick, pace[0] + Math.random() * (pace[1] - pace[0]));
    };
    tick();
  });
}

/**
 * Tabs and steps that slide the way you went: forward enters from the right, back from the left.
 * `host` holds the panels; all but one are [hidden]. Safe to call again mid-slide.
 */
export function showPanel(host, index, { distance = 24, time = 260 } = {}) {
  const panels = [...host.children];
  const from = panels.findIndex((p) => !p.hidden && !p.dataset.leaving);
  const next = panels[index], old = panels[from];
  if (!next || index === from) return next;
  panels.forEach((p) => {
    p.getAnimations().forEach((a) => a.cancel());
    delete p.dataset.leaving;
    p.inert = false;
    if (p !== old) p.hidden = true;
  });
  next.hidden = false;
  if (!old || reduced()) { if (old) old.hidden = true; return next; }
  const dir = index > from ? 1 : -1, easing = "cubic-bezier(0.2, 0.85, 0.3, 1)";
  Object.assign(host.style, { display: "grid", overflowX: "clip" });
  old.style.gridArea = next.style.gridArea = "1 / 1";
  const turn = String((host.ixTurn = (host.ixTurn || 0) + 1));
  old.dataset.leaving = turn;
  old.inert = true;
  next.animate([{ opacity: 0, transform: `translateX(${dir * distance}px)` }, { opacity: 1, transform: "none" }], { duration: time, easing });
  const out = old.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${-dir * distance}px)` }], { duration: time * 0.6, easing, fill: "forwards" });
  const leave = () => {
    if (old.dataset.leaving !== turn) return; // a newer call already took over
    old.hidden = true; old.inert = false; delete old.dataset.leaving; out.cancel();
  };
  out.finished.then(leave).catch(() => {});
  setTimeout(leave, time); // a background tab may never finish the animation
  return next;
}

/**
 * Open a <dialog> that grows out of the card that was pressed, and shrinks back into it.
 * Any [data-close] inside the dialog, and Escape, close it. Returns the close function.
 */
export function expandCard(card, dialog, { time = 380 } = {}) {
  if (dialog.open) return () => {};
  dialog.showModal();
  let anim = null;
  if (!reduced()) {
    const a = card.getBoundingClientRect(), b = dialog.getBoundingClientRect();
    anim = dialog.animate([
      { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`,
        clipPath: `inset(0 ${Math.max(0, b.width - a.width)}px ${Math.max(0, b.height - a.height)}px 0 round ${getComputedStyle(card).borderRadius})` },
      { transform: "none", clipPath: `inset(0 0 0 0 round ${getComputedStyle(dialog).borderRadius})` },
    ], { duration: time, easing: "cubic-bezier(0.6, 0, 0.3, 1)", fill: "both" });
  }
  const stop = new AbortController();
  const done = () => {
    if (stop.signal.aborted) return;
    stop.abort(); anim?.cancel(); if (dialog.open) dialog.close(); card.focus?.();
  };
  const close = () => {
    if (!anim) return done();
    anim.onfinish = done;
    if (anim.playbackRate > 0) anim.reverse(); // reverses from wherever it is, so it can be interrupted
    setTimeout(done, time + 60); // a background tab may never finish the animation
  };
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); }, { signal: stop.signal });
  dialog.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); }, { signal: stop.signal });
  dialog.addEventListener("close", done, { signal: stop.signal });
  return close;
}
