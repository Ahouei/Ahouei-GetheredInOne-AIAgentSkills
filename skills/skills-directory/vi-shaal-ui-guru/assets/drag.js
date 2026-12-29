/*
  UI Guru drag.js
  Drag and drop for boards, calendars and ordered lists, built on pointer events (mouse, touch and
  pen) with a full keyboard path and live announcements. No dependencies. Pairs with drag.css.
  When to make something draggable, and how it should feel: references/interaction-patterns.md
  section 12.

  import { dragDrop } from "./drag.js";
  const stop = dragDrop(board, {
    onDrop: ({ item, from, to, index }) => save(item.dataset.id, to.dataset.status, index),
  });

  Markup:
    <div class="board">                                  the root passed to dragDrop()
      <section data-drop-zone aria-label="Review">       a target (a column, a day cell, a list)
        <ul data-drop-list>                              optional: where items go inside the zone
          <li data-drag-item>…</li>                      a draggable item
    data-drop-sort="false" on a zone appends items instead of placing them by position (day cells).
    data-drop-axis="x" on a zone whose items run in a row (default "y").
    A `.drag-handle` (or the `handle` option) inside an item: only the handle starts a drag, and on
    touch it starts at once instead of after a long press.

  Mouse: drag after a 5px move, so a click still opens the item. Touch and pen: hold `hold` ms, then
  drag; a quick swipe keeps scrolling the page. Keyboard: focus an item, Space (or Enter when the
  item is not itself a link or button) picks it up, arrow keys move it, Space or Enter drops,
  Escape cancels. Near the edge of a scrolling column, board or page it scrolls on its own.

  WCAG 2.2 SC 2.5.7 also needs a single-click path for every drag: give each item a "Move to" menu
  (columns, a date picker, Move up / down). This helper does not add that menu; the page does.
*/

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const NO_DRAG = "button, a[href], input, select, textarea, label, summary, [contenteditable], [data-no-drag]";
const EDGE = 56;          // px from a scroller's edge where auto-scroll starts
const MAX_SPEED = 18;     // px per frame at the very edge
const MOVE_EASE = "cubic-bezier(0.6, 0, 0.3, 1)";   // --ease-in-out: things travelling on screen

// motion.js timeFor(): time grows with the log of distance, so long moves are not sluggish
const timeFor = (px) => Math.min(1200, (140 + 70 * Math.log2(1 + Math.abs(px) / 24)));

function say(text) {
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

// A rect without the running FLIP transform, so hit tests do not chase moving targets.
function layoutRect(el) {
  const r = el.getBoundingClientRect();
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return r;
  const m = new DOMMatrixReadOnly(t);
  return { left: r.left - m.e, top: r.top - m.f, right: r.right - m.e, bottom: r.bottom - m.f, width: r.width, height: r.height };
}

function scrollParents(el) {
  const out = [];
  for (let n = el; n && n !== document.body; n = n.parentElement) {          // the root itself may scroll (a board)
    const s = getComputedStyle(n);
    if (/(auto|scroll)/.test(s.overflowX + s.overflowY)) out.push(n);
  }
  out.push(document.scrollingElement || document.documentElement);
  return out;
}

/**
 * Make the items inside `root` draggable between its drop zones.
 * Returns a function that removes every listener.
 *
 * options:
 *   item, zone, list   selectors (defaults: [data-drag-item], [data-drop-zone], [data-drop-list])
 *   handle             selector for a grab handle inside each item (default ".drag-handle" if present)
 *   hold               touch / pen long press in ms before a drag starts (default 320)
 *   grid               keyboard: zones form a grid this many columns wide (a month: 7). 0 = one row
 *                      of zones (board columns): left / right change zone, up / down change position
 *   canDrop(item, zone)          return false to refuse a zone (it shows "no-drop", no slot)
 *   label(item), zoneLabel(zone) text for announcements
 *   onDrop({ item, from, to, index, fromIndex, via })   after a drop that changed something.
 *                      Return false, or a promise that rejects, to send the item back.
 *   onCancel(item)
 */
export function dragDrop(root, {
  item: ITEM = "[data-drag-item]",
  zone: ZONE = "[data-drop-zone]",
  list: LIST = "[data-drop-list]",
  handle: HANDLE = ".drag-handle",
  hold = 320,
  grid = 0,
  canDrop = () => true,
  label = (el) => (el.getAttribute("aria-label") || el.textContent).trim().replace(/\s+/g, " ").slice(0, 80),
  zoneLabel = (z) => z.getAttribute("aria-label") || z.dataset.dropLabel || "list",
  onDrop,
  onCancel,
} = {}) {
  const zones = () => [...(root.matches(ZONE) ? [root] : []), ...root.querySelectorAll(ZONE)];   // a single list can be its own zone
  const listOf = (z) => z.querySelector(LIST) || z;
  const zoneOf = (el) => el.closest(ZONE);
  const itemsIn = (z, except) => [...listOf(z).children].filter((c) => c.matches(ITEM) && c !== except);
  const handleOf = (el) => (HANDLE ? el.querySelector(HANDLE) : null);
  const position = (el) => {
    const z = zoneOf(el);
    const all = itemsIn(z);
    return { zone: z, index: all.indexOf(el), count: all.length };
  };

  // every item is reachable by keyboard
  const prepare = () => root.querySelectorAll(ITEM).forEach((el) => {
    const h = handleOf(el) || el;
    if (!h.matches("a[href], button, [tabindex]")) h.tabIndex = 0;
  });
  prepare();
  const watcher = new MutationObserver(prepare);
  watcher.observe(root, { childList: true, subtree: true });

  // ---------- moving the slot with FLIP ----------
  const flip = (els, change) => {
    if (reduced()) { change(); return; }
    // start from where each item is drawn now (mid-animation too), so a second move never jumps
    const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
    change();
    for (const [el, a] of before) {
      if (!el.isConnected) continue;
      el.getAnimations().forEach((an) => an.cancel());
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (!dx && !dy) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: 180, easing: MOVE_EASE });
    }
  };
  const neighbours = (...zs) => [...new Set(zs.filter(Boolean))].flatMap((z) => itemsIn(z));
  const place = (el, z, index) => {
    const list = listOf(z);
    const others = itemsIn(z, el);
    let ref;
    if (index == null || z.dataset.dropSort === "false" || index >= others.length) {
      // after the last item, so a trailing "Add" button or note in the list stays last
      ref = others.length ? others[others.length - 1].nextElementSibling : null;
    } else ref = others[index];
    if (ref === el) ref = el.nextElementSibling;
    if (el.parentElement === list && el.nextElementSibling === ref) return false;
    flip(neighbours(zoneOf(el), z), () => list.insertBefore(el, ref));
    return true;
  };

  // ---------- pointer dragging ----------
  let g = null;   // the current gesture

  const pick = (el, x, y) => {
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.removeAttribute("id");
    ghost.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    ghost.removeAttribute("data-drag-item");
    ghost.classList.add("drag-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    // inline, so no card recipe (position: relative, a hover transform) can pull it back into flow
    Object.assign(ghost.style, {
      position: "fixed", left: `${r.left}px`, top: `${r.top}px`, right: "auto", bottom: "auto", margin: "0",
      width: `${r.width}px`, height: `${r.height}px`, maxWidth: "none", transform: "none", pointerEvents: "none",
    });
    root.append(ghost);
    getSelection()?.removeAllRanges();
    requestAnimationFrame(() => ghost.classList.add("is-lifted"));
    el.classList.add("is-drag-slot");
    root.dataset.dragging = "";
    document.documentElement.classList.add("is-dragging");
    const from = position(el);
    Object.assign(g, {
      active: true, el, ghost, rect: r, offX: x - r.left, offY: y - r.top,
      from: from.zone, fromIndex: from.index, home: { list: el.parentElement, next: el.nextElementSibling },
      scrollers: [...new Set([...scrollParents(root), ...zones().flatMap((z) => [listOf(z), z])])]
        .filter((s) => s === document.scrollingElement || s.scrollHeight > s.clientHeight || s.scrollWidth > s.clientWidth),
      over: null,
    });
    say(`Picked up: ${label(el)}.`);
    track(x, y);
    g.raf = requestAnimationFrame(autoScroll);
  };

  const goHome = () => {
    const { el, home } = g;
    const z = zoneOf(home.list) || g.from;
    const ref = home.next && home.next.parentElement === home.list ? home.next : null;
    if (el.parentElement === home.list && el.nextElementSibling === ref) return;
    flip(neighbours(zoneOf(el), z), () => home.list.insertBefore(el, ref));
  };

  const setOver = (z, ok) => {
    if (g.over && g.over !== z) delete g.over.dataset.dragOver;
    g.over = z;
    if (z) z.dataset.dragOver = ok ? "yes" : "no";
  };

  const zoneAt = (x, y) => {
    const hit = document.elementFromPoint(x, y)?.closest(ZONE);
    if (hit && root.contains(hit)) return hit;
    // forgiving: the gap between two columns or day cells still counts
    return zones().find((z) => {
      const r = z.getBoundingClientRect();
      return x > r.left - 16 && x < r.right + 16 && y > r.top - 16 && y < r.bottom + 16;
    }) || null;
  };

  const indexAt = (z, x, y) => {
    if (z.dataset.dropSort === "false") return null;
    const others = itemsIn(z, g.el);
    if (!others.length) return 0;
    const axis = z.dataset.dropAxis || "y";
    let best = 0, bestD = Infinity, bestR = null;
    others.forEach((o, i) => {
      const r = layoutRect(o);
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD) { bestD = d; best = i; bestR = r; }
    });
    const after = axis === "x" ? x > bestR.left + bestR.width / 2 : y > bestR.top + bestR.height / 2;
    return best + (after ? 1 : 0);
  };

  const track = (x, y) => {
    g.x = x; g.y = y;
    g.ghost.style.translate = `${x - g.offX - g.rect.left}px ${y - g.offY - g.rect.top}px`;
    const z = zoneAt(x, y);
    if (!z) { setOver(null); goHome(); return; }
    const ok = canDrop(g.el, z) !== false;
    setOver(z, ok);
    if (!ok) { goHome(); return; }
    place(g.el, z, indexAt(z, x, y));
  };

  const autoScroll = () => {
    if (!g?.active) return;
    let moved = false;
    for (const s of g.scrollers) {
      const page = s === document.scrollingElement;
      const r = page ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : s.getBoundingClientRect();
      if (g.x < r.left - EDGE || g.x > r.right + EDGE || g.y < r.top - EDGE || g.y > r.bottom + EDGE) continue;
      const speed = (d) => (d < EDGE ? Math.ceil(MAX_SPEED * (1 - Math.max(0, d) / EDGE) ** 2) : 0);
      const dx = speed(r.right - g.x) - speed(g.x - r.left);
      const dy = speed(r.bottom - g.y) - speed(g.y - r.top);
      if (!dx && !dy) continue;
      const before = [s.scrollLeft, s.scrollTop];
      s.scrollBy(dx, dy);
      if (s.scrollLeft !== before[0] || s.scrollTop !== before[1]) moved = true;
    }
    if (moved) track(g.x, g.y);
    g.raf = requestAnimationFrame(autoScroll);
  };

  const land = (commit) => {
    const { el, ghost } = g;
    cancelAnimationFrame(g.raf);
    setOver(null);
    const to = zoneOf(el);
    const target = layoutRect(el);
    const dx = target.left - g.rect.left, dy = target.top - g.rect.top;
    const finish = () => {
      ghost.remove();
      el.classList.remove("is-drag-slot");
    };
    if (reduced()) finish();
    else {
      const [cx, cy] = (ghost.style.translate || "0px 0px").split(" ").map(parseFloat);
      const ms = timeFor(Math.hypot(dx - cx, dy - (cy || 0)));
      ghost.style.transition = `translate ${ms}ms ${MOVE_EASE}, scale ${ms}ms ${MOVE_EASE}, rotate ${ms}ms ${MOVE_EASE}, box-shadow ${ms}ms ${MOVE_EASE}`;
      ghost.classList.remove("is-lifted");
      ghost.style.translate = `${dx}px ${dy}px`;
      setTimeout(finish, ms + 30);
    }
    delete root.dataset.dragging;
    document.documentElement.classList.remove("is-dragging");
    commit(to);
  };

  const commitDrop = (el, from, fromIndex, home, via) => {
    const now = position(el);
    if (now.zone === from && now.index === fromIndex) { onCancel?.(el); return; }
    say(`Dropped in ${zoneLabel(now.zone)}, position ${now.index + 1} of ${now.count}.`);
    const back = () => {
      const ref = home.next && home.next.parentElement === home.list ? home.next : null;
      flip(neighbours(now.zone, from), () => home.list.insertBefore(el, ref));
      say(`Could not move ${label(el)}. It is back in ${zoneLabel(from)}.`);
    };
    let result;
    try { result = onDrop?.({ item: el, from, to: now.zone, index: now.index, fromIndex, via }); }
    catch (err) { back(); throw err; }
    if (result === false) back();
    else if (result && typeof result.then === "function") result.then((ok) => { if (ok === false) back(); }, back);
  };

  const onDown = (e) => {
    if (g || e.button > 0 || !e.isPrimary) return;
    const el = e.target.closest(ITEM);
    if (!el || !root.contains(el) || el.classList.contains("drag-ghost")) return;
    const h = handleOf(el);
    const onHandle = h && h.contains(e.target);
    if (h && !onHandle) return;                                   // this item drags by its handle only
    const control = e.target.closest(NO_DRAG);                    // a button or link inside the item
    if (!onHandle && control && control !== el && el.contains(control)) return;
    const touch = e.pointerType !== "mouse";
    g = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, el, touch, onHandle, active: false };
    if (touch && !onHandle) {
      g.timer = setTimeout(() => {
        if (!g || g.active) return;
        // Android only, and only once the page has had a tap (Chrome blocks it before that)
        if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(8);
        pick(el, g.x, g.y);
      }, hold);
    }
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancelPointer);
    root.addEventListener("touchmove", blockScroll, { passive: false });
    root.addEventListener("contextmenu", blockMenu);
  };

  const onMove = (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (g.active) { e.preventDefault(); track(e.clientX, e.clientY); return; }
    g.x = e.clientX; g.y = e.clientY;
    const dist = Math.hypot(e.clientX - g.sx, e.clientY - g.sy);
    if (g.touch && !g.onHandle) { if (dist > 8) end(); return; }  // moved before the hold: it is a scroll
    if (dist > (g.touch ? 3 : 5)) pick(g.el, g.sx, g.sy), track(e.clientX, e.clientY);
  };

  const onUp = (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (g.active) {
      const { el, from, fromIndex, home } = g;
      swallowClick(0);
      if (!g.over || g.over.dataset.dragOver === "no") goHome();
      land(() => commitDrop(el, from, fromIndex, home, "pointer"));
    }
    end();
  };

  const onCancelPointer = (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (g.active) { const el = g.el; goHome(); land(() => onCancel?.(el)); say("Move cancelled."); }
    end();
  };

  const blockScroll = (e) => { if (g?.active) e.preventDefault(); };
  // the browser's own drag (of selected text, a link, an image) would cancel the pointer stream
  const blockNative = (e) => { if (g) e.preventDefault(); };
  const blockMenu = (e) => { if (g?.touch) e.preventDefault(); };

  const end = () => {
    if (g) clearTimeout(g.timer);
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onCancelPointer);
    root.removeEventListener("touchmove", blockScroll);
    root.removeEventListener("contextmenu", blockMenu);
    g = null;
  };

  // the click that follows a drag must not open the item
  const swallowClick = (ms) => {
    const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    addEventListener("click", swallow, { capture: true, once: true });
    const drop = () => setTimeout(() => removeEventListener("click", swallow, { capture: true }), 0);
    if (ms) addEventListener("pointerup", drop, { once: true }); else drop();
  };

  const onEsc = (e) => {
    if (e.key !== "Escape" || !g?.active) return;
    e.preventDefault();
    swallowClick(1);     // the button is still down: drop the guard after it comes up
    const el = g.el;
    goHome();
    land(() => onCancel?.(el));
    say("Move cancelled.");
    end();
  };

  // ---------- keyboard ----------
  let k = null;   // the item picked up with the keyboard

  const focusItem = (el) => {
    const f = handleOf(el) || el;
    f.focus({ preventScroll: true });
    f.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduced() ? "auto" : "smooth" });
  };
  const announcePlace = (el) => {
    const p = position(el);
    say(`${zoneLabel(p.zone)}, position ${p.index + 1} of ${p.count}.`);
  };

  const keyMove = (key) => {
    const el = k.el, p = position(el), all = zones();
    let zi = all.indexOf(p.zone), index = p.index;
    const step = (d) => {
      for (let i = zi + d; i >= 0 && i < all.length; i += d) if (canDrop(el, all[i]) !== false) return i;
      return -1;
    };
    if (grid > 0 || key === "ArrowLeft" || key === "ArrowRight") {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -grid, ArrowDown: grid }[key];
      if (!d) return;
      const next = step(d);
      if (next < 0) return;
      zi = next;
      index = Math.min(index, itemsIn(all[zi], el).length);
    } else {
      if (p.zone.dataset.dropSort === "false") return;
      index = Math.max(0, Math.min(p.count - 1, index + (key === "ArrowUp" ? -1 : 1)));
      if (index === p.index) return;
    }
    k.moving = true;
    place(el, all[zi], index);
    focusItem(el);
    k.moving = false;
    announcePlace(el);
  };

  const keyEnd = (drop) => {
    const { el, from, fromIndex, home } = k;
    el.classList.remove("is-picked");
    delete root.dataset.dragging;
    k = null;
    if (drop) commitDrop(el, from, fromIndex, home, "keyboard");
    else {
      const ref = home.next && home.next.parentElement === home.list ? home.next : null;
      if (!(el.parentElement === home.list && el.nextElementSibling === ref)) {
        flip(neighbours(zoneOf(el), from), () => home.list.insertBefore(el, ref));
        focusItem(el);
      }
      say(`Move cancelled. ${label(el)} is back in ${zoneLabel(from)}.`);
      onCancel?.(el);
    }
  };

  const onKey = (e) => {
    const el = e.target.closest(ITEM);
    if (!el || !root.contains(el)) return;
    const own = e.target === el || e.target === handleOf(el);
    if (!own) return;
    if (!k) {
      const nativeAction = el.matches("a[href], button") && e.target === el;
      if (e.key === " " || (e.key === "Enter" && !nativeAction)) {
        e.preventDefault();
        const p = position(el);
        k = { el, from: p.zone, fromIndex: p.index, home: { list: el.parentElement, next: el.nextElementSibling } };
        el.classList.add("is-picked");
        root.dataset.dragging = "";
        const keys = grid > 0 ? "Arrow keys move it a day or a week" : "Arrow keys move it";
        say(`Picked up: ${label(el)}. ${zoneLabel(p.zone)}, position ${p.index + 1} of ${p.count}. ${keys}, Space drops, Escape cancels.`);
      }
      return;
    }
    if (k.el !== el) return;
    if (e.key.startsWith("Arrow")) { e.preventDefault(); keyMove(e.key); }
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); keyEnd(true); }
    else if (e.key === "Escape") { e.preventDefault(); keyEnd(false); }
    else if (e.key === "Tab") keyEnd(false);
  };

  const onBlur = (e) => {
    if (!k || k.moving) return;
    if (!k.el.contains(e.relatedTarget)) keyEnd(false);
  };

  root.addEventListener("pointerdown", onDown);
  root.addEventListener("dragstart", blockNative);
  root.addEventListener("keydown", onKey);
  root.addEventListener("focusout", onBlur);
  addEventListener("keydown", onEsc);

  return () => {
    end();
    watcher.disconnect();
    root.removeEventListener("pointerdown", onDown);
    root.removeEventListener("dragstart", blockNative);
    root.removeEventListener("keydown", onKey);
    root.removeEventListener("focusout", onBlur);
    removeEventListener("keydown", onEsc);
  };
}
