// The First Virus — EffectCraft builder, editor style: one precomp per scene ("Scenes" folder) cut on the main
// timeline, a marker per voice line, keyframed animation (eased, visible in the Graph Editor), audio on the main comp.
// Run as: words.js + lib.jsx + scenes.jsx + "step(N);"  (0 = main comp + audio + markers, 1..11 = scenes).
var FPS = 30, MAIN = "The First Virus";
var DIR = "D:/Desktop/videostudio/projects/2026-12-inventions-first-virus/ec/assets/";
function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
var PAPER = hex("#F6E7D7"), INK = hex("#1D1A17"), CLAY = hex("#E8501C"), GOOD = hex("#1E9E57"), DCLAY = hex("#0E5A31"), GOLD = hex("#D98B1F"), RED = hex("#C8372D"), DARK = hex("#14181A"), WHITE = [1, 1, 1], GREY = hex("#7A736A");
var F_SMALL = "Poppins-Medium", F_BOLD = "Poppins-Bold", F_NUM = "Sora-Bold", F_KEY = "Poppins-ExtraBold";

function at(word, nth) {
  nth = nth || 0; var n = 0;
  for (var i = 0; i < W.length; i++) if (W[i][0] === word) { if (n === nth) return Math.round(W[i][1] * FPS); n++; }
  throw new Error("word " + word + " #" + nth + " not found");
}
var END = Math.round(W[W.length - 1][2] * FPS), TOTAL = END + 30;
// scene starts = first word of each voice line
var S = [0, at("in"), at("it"), at("and"), at("it", 3), at("so"), at("the", 3), at("like"), TOTAL];
var NSC = 8;
var LINES = ["The first computer virus was just a joke.", "In 1971, an engineer named Bob Thomas wrote a tiny program for ARPANET, the early internet.", "It jumped from computer to computer all by itself.",
  "And on every machine it reached, it printed one line: I'm the Creeper. Catch me if you can.", "It stole nothing. It destroyed nothing. It was an experiment.",
  "So Ray Tomlinson wrote a second program, called Reaper, to hunt it down.", "The first virus and the first antivirus came from the same lab.", "Like, share, and follow for the next first invention."];

// ---- project helpers
function item(name) { for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name === name) return app.project.item(i); return null; }
function folder(name) { return item(name) || app.project.items.addFolder(name); }
function foot(file, bin) {
  var f = item(file); if (f) return f;
  f = app.project.importFile(new ImportOptions(new File(DIR + file))); f.parentFolder = folder(bin || "Images"); return f;
}
var CMP, BASE, SCN; // current scene precomp, its global start frame, its index
function T(fr) { return (fr - BASE) / FPS; } // global frame -> precomp seconds

// ---- keyframes: kf(prop, [[frame, value], ...]) ; frames are GLOBAL; eases: "out" (fast start, soft stop), "inout", "lin"
function kf(prop, keys, ease) {
  ease = ease || "out";
  for (var i = 0; i < keys.length; i++) prop.setValueAtTime(T(keys[i][0]), keys[i][1]);
  if (ease === "lin") return prop;
  var dims = (prop.matchName === "ADBE Position" || !(prop.value instanceof Array)) ? 1 : prop.value.length;
  function E(inf) { var a = []; for (var d = 0; d < dims; d++) a.push(new KeyframeEase(0, inf)); return a; }
  for (var k = 1; k <= prop.numKeys; k++) {
    var inI = ease === "out" ? 88 : 66, outI = ease === "out" ? 18 : 66;
    try { prop.setTemporalEaseAtKey(k, E(inI), E(outI)); } catch (e) {}
  }
  return prop;
}
function tr(L, n) { return L.property("Transform").property(n); }
// entry: settles in `dur` frames (8-10 like the references) from an offset + small scale + blur, then drifts slowly up
function enter(L, fr, o) {
  o = o || {}; var d = o.dur || 11, P = tr(L, "Position").value, Sc = tr(L, "Scale").value, end = BASE + CMP.duration * FPS;
  var dx = o.dx || 0, dy = o.dy === undefined ? 40 : o.dy, drift = o.drift === undefined ? Math.min(90, Math.round(16 * Math.max(0, CMP.duration - (fr - BASE + d) / FPS))) : o.drift;
  if (dx || dy || drift) {
    kf(tr(L, "Position"), [[fr, [P[0] + dx, P[1] + dy]], [fr + d, [P[0], P[1]]]]);
    if (drift) tr(L, "Position").setValueAtTime(T(end), [P[0], P[1] - drift]);
  }
  if (o.from !== 1) { var f = o.from || 0.9; kf(tr(L, "Scale"), [[fr, [Sc[0] * f, Sc[1] * f]], [fr + d, [Sc[0], Sc[1]]]]); }
  var op = tr(L, "Opacity").value; kf(tr(L, "Opacity"), [[fr, 0], [fr + 9, op]], "lin");
  if (o.blur !== 0) { var b = L.property("Effects").addProperty("ADBE Gaussian Blur 2"); b.name = "Entry blur"; b.property("Repeat Edge Pixels").setValue(0); kf(b.property("Blurriness"), [[fr, o.blur || 12], [fr + d, 0]]); }
  return L;
}
function shadow(L, dist, soft, op) {
  var d = L.property("Effects").addProperty("ADBE Drop Shadow"); d.name = "Contact shadow";
  d.property("Shadow Color").setValue([0.24, 0.16, 0.08, 1]); d.property("Opacity").setValue(op || 26);
  d.property("Direction").setValue(180); d.property("Distance").setValue(dist || 18); d.property("Softness").setValue(soft || 44);
}

// ---- builders (all coordinates on the 1080x1920 frame, frames global)
function img(file, x, yTop, w, fr, o) {
  o = o || {}; var f = foot(file), L = CMP.layers.add(f), sc = w / f.width * 100, h = f.height * w / f.width;
  L.name = o.name || file.replace(/\.(png|jpg)$/, "");
  var an = o.anchor || [f.width / 2, f.height];
  tr(L, "Anchor Point").setValue(an); tr(L, "Scale").setValue([sc, sc]);
  tr(L, "Position").setValue([x - w / 2 + an[0] * w / f.width, yTop + an[1] * w / f.width]);
  if (o.shadow !== false) shadow(L, 22, 46, 26);
  if (fr !== null) enter(L, fr, o);
  return L;
}
function text(str, x, yTop, size, font, color, fr, o) {
  o = o || {};
  var L = CMP.layers.addText(str), st = L.property("Source Text"), d = st.value;
  d.fontSize = size; d.font = font; d.fillColor = color; d.tracking = o.tracking || 0; d.applyStroke = false;
  d.justification = o.left ? ParagraphJustification.LEFT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY;
  st.setValue(d); if (o.family) { d = st.value; d.fontFamily = o.family; d.fontStyle = o.style; st.setValue(d); }
  L.name = (o.name || str).substr(0, 30);
  tr(L, "Position").setValue([x, yTop + size * 0.78]);
  if (o.expr) { st.expression = o.expr; L.motionBlur = false; }
  if (fr !== null) enter(L, fr, { dy: o.dy === undefined ? 14 : o.dy, from: o.from || 0.97, blur: 7, dur: 8, drift: o.drift || 0 });
  return L;
}
function accent(str, x, yTop, size, color, fr, o) { o = o || {}; o.family = "PlayfairDisplay"; o.style = "BoldItalic"; return text(str, x, yTop, size, "PlayfairDisplay-Italic", color, fr, o); }
// spoken line: one layer per word, centred as a whole; each word lands on its own frame
function line(words, cx, yTop, size, font, color, o) {
  o = o || {}; var Ls = [], ws = [], total = 0, gap = size * 0.27;
  for (var k = 0; k < words.length; k++) {
    var L = o.serif ? accent(words[k][0], 0, yTop, size, words[k][2] || color, null, { left: true }) : text(words[k][0], 0, yTop, size, font, words[k][2] || color, null, { left: true });
    tr(L, "Anchor Point").setValue([0, 0]);
    var r = L.sourceRectAtTime(0, false); ws.push(r.width + r.left); total += r.width + r.left + (k ? gap : 0); Ls.push(L);
  }
  var x = cx - total / 2;
  for (var k = 0; k < Ls.length; k++) {
    tr(Ls[k], "Position").setValue([x, yTop + size * 0.78]);
    enter(Ls[k], words[k][1] - 2, { dy: 12, from: 0.97, blur: 6, dur: 8, drift: 0 }); x += ws[k] + gap;
  }
  return Ls;
}
// shape layer: rounded rect / ellipse; anchor "c" centre, "l" left-middle (grow X), "b" bottom-centre (grow Y)
function rect(name, x, y, w, h, r, color, o) {
  o = o || {}; var L = CMP.layers.addShape(); L.name = name;
  var g = L.property("Contents").addProperty("ADBE Vector Group");
  var rr = g.property("Contents").addProperty("ADBE Vector Shape - " + (o.ellipse ? "Ellipse" : "Rect"));
  rr.property("Size").setValue([w, h]); if (!o.ellipse) rr.property("Roundness").setValue(r);
  var an = o.anchor || "c";
  rr.property("Position").setValue(an === "l" ? [w / 2, 0] : an === "b" ? [0, -h / 2] : [0, 0]);
  if (o.stroke) { var sk = g.property("Contents").addProperty("ADBE Vector Graphic - Stroke"); sk.property("Color").setValue(o.strokeColor || color); sk.property("Stroke Width").setValue(o.stroke); }
  if (!o.noFill) g.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(color);
  tr(L, "Position").setValue([an === "l" ? x : x + w / 2, an === "b" ? y + h : y + h / 2]);
  if (o.shadow) shadow(L, 16, 36, 22);
  if (o.fr !== undefined) enter(L, o.fr, { dy: o.dy === undefined ? 20 : o.dy, from: o.from || 0.9, blur: 6, drift: o.drift || 0 });
  return L;
}
function grow(L, axis, fr, d) { kf(tr(L, "Scale"), [[fr, axis === "x" ? [0, 100] : [100, 0]], [fr + d, [100, 100]]]); }
// open stroke path drawn on with Trim Paths (pts in frame coords)
function stroke(name, pts, color, width, fr, d, closed) {
  var L = CMP.layers.addShape(); L.name = name;
  var g = L.property("Contents").addProperty("ADBE Vector Group");
  var p = g.property("Contents").addProperty("ADBE Vector Shape - Group"), s = new Shape(); s.vertices = pts; s.closed = !!closed; p.property("Path").setValue(s);
  var sk = g.property("Contents").addProperty("ADBE Vector Graphic - Stroke"); sk.property("Color").setValue(color); sk.property("Stroke Width").setValue(width);
  try { sk.property("Line Cap").setValue(2); sk.property("Line Join").setValue(2); } catch (e) {}
  var t = g.property("Contents").addProperty("ADBE Vector Filter - Trim"); kf(t.property("End"), [[fr, 0], [fr + d, 100]]);
  tr(L, "Position").setValue([0, 0]); tr(L, "Anchor Point").setValue([0, 0]);
  return L;
}

// ---- extra motion: spinning arc ring behind a hero, twinkling 4-point stars in the corners, soft bottom fade for cut-outs
function ring(name, x, y, d, color, fr, o) {
  o = o || {}; var L = CMP.layers.addShape(); L.name = name;
  var g = L.property("Contents").addProperty("ADBE Vector Group");
  g.property("Contents").addProperty("ADBE Vector Shape - Ellipse").property("Size").setValue([d, d]);
  var sk = g.property("Contents").addProperty("ADBE Vector Graphic - Stroke"); sk.property("Color").setValue(color); sk.property("Stroke Width").setValue(o.w || 6);
  try { sk.property("Line Cap").setValue(2); } catch (e) {}
  var t = g.property("Contents").addProperty("ADBE Vector Filter - Trim"); t.property("Start").setValue(0);
  kf(t.property("End"), [[fr, 0], [fr + 22, o.arc || 68]], "inout");
  tr(L, "Position").setValue([x, y]); tr(L, "Opacity").setValue(o.op || 55);
  tr(L, "Rotation").expression = "time*" + (o.speed || 14);
  L.moveToEnd(); return L;
}
function star(name, x, y, r, color, fr, o) {
  o = o || {}; var L = CMP.layers.addShape(); L.name = name;
  var g = L.property("Contents").addProperty("ADBE Vector Group");
  var st = g.property("Contents").addProperty("ADBE Vector Shape - Star");
  st.property("Type").setValue(1); st.property("Points").setValue(4); st.property("Outer Radius").setValue(r); st.property("Inner Radius").setValue(r * 0.24);
  g.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(color);
  tr(L, "Position").setValue([x, y]);
  tr(L, "Rotation").expression = "time*" + (o.speed || 36);
  var seed = o.seed || 0; tr(L, "Scale").expression = "s=100+16*Math.sin(time*4+" + seed + "); [s,s]";
  kf(tr(L, "Opacity"), [[fr, 0], [fr + 10, o.op || 90]], "lin");
  L.motionBlur = false; return L;
}
function sparkles(fr, pts) { for (var i = 0; i < pts.length; i++) star("sparkle " + (i + 1), pts[i][0], pts[i][1], pts[i][2] || 26, i % 2 ? CLAY : GOLD, fr + i * 5, { seed: i * 1.7, speed: i % 2 ? -30 : 36 }); }
function softBottom(L, w, h, from, feather) { // fade a cut-out's cropped bottom edge: mask with a feathered lower edge
  var m = L.property("Masks").addProperty("Mask"), sh = new Shape();
  sh.vertices = [[-300, -300], [w + 300, -300], [w + 300, from], [-300, from]]; sh.closed = true;
  m.property("Mask Path").setValue(sh); m.property("Mask Feather").setValue([feather, feather]);
}

function burst(x, y, fr, color, n, dist) { // small star burst: stars fly out and fade
  n = n || 6; dist = dist || 120;
  for (var k = 0; k < n; k++) {
    var a = k / n * Math.PI * 2 + 0.4, L = star("burst " + (k + 1), x, y, 14 + (k % 2) * 6, k % 2 ? CLAY : GOLD, fr, { seed: k, speed: 90 });
    while (tr(L, "Opacity").numKeys > 0) tr(L, "Opacity").removeKey(1);
    kf(tr(L, "Position"), [[fr, [x, y]], [fr + 16, [x + Math.cos(a) * dist, y + Math.sin(a) * dist]]], "out");
    kf(tr(L, "Opacity"), [[fr, 100], [fr + 6, 100], [fr + 18, 0]], "lin");
  }
}
function check(x, y, fr, color) { return stroke("check", [[x - 28, y], [x - 6, y + 24], [x + 34, y - 28]], color, 14, fr, 8); }
function spin(L, sp) { tr(L, "Rotation").expression = "time*" + sp; }

// ---- smooth "move aside" for a placed image: after it has arrived, scale it up and slide it to a new spot (eased in/out)
function moveTo(L, f0, f1, fromPos, toPos, fromSc, toSc) {
  kf(tr(L, "Position"), [[f0, fromPos], [f1, toPos]], "inout");
  kf(tr(L, "Scale"), [[f0, [fromSc, fromSc]], [f1, [toSc, toSc]]], "inout");
}
function fadeIn(L, fr, d) { kf(tr(L, "Opacity"), [[fr, 0], [fr + (d || 8), 100]], "lin"); }
// popup card (video-shotcraft deck-deal + press idea): a null drives the whole card; children are parented to it
function popCard(cx, cy, w, h, fr, press, name) {
  var nul = CMP.layers.addNull(); nul.name = name + " (card)";
  tr(nul, "Anchor Point").setValue([0, 0]); tr(nul, "Position").setValue([cx, cy]);
  var body = rect(name + " body", cx - w / 2, cy - h / 2, w, h, 44, WHITE, { shadow: true });
  return { nul: nul, body: body, kids: [body], cx: cx, cy: cy, fr: fr, press: press };
}
function popFinish(c) {
  for (var i = 0; i < c.kids.length; i++) { var K = c.kids[i], sc = tr(K, "Scale").value, rt = tr(K, "Rotation").value; K.parent = c.nul; tr(K, "Scale").setValue(sc); tr(K, "Rotation").setValue(rt); fadeIn(K, c.fr, 8); }
  kf(tr(c.nul, "Position"), [[c.fr, [c.cx, c.cy + 760]], [c.fr + 18, [c.cx, c.cy]]], "out");
  kf(tr(c.nul, "Rotation"), [[c.fr, 9], [c.fr + 18, 0]], "out");
  kf(tr(c.nul, "Scale"), [[c.fr, [88, 88]], [c.fr + 18, [100, 100]], [c.press, [100, 100]], [c.press + 5, [93, 93]], [c.press + 12, [102, 102]], [c.press + 20, [100, 100]]], "inout");
}

// ================= motif kit (editorial cream template) =================
function keyLine(words, cx, yTop, color, maxW, cap) { // one huge key line, size fitted to the width (ExtraBold: caps 0.74 em, lowercase 0.6, punctuation 0.3)
  var n = 0; for (var i = 0; i < words.length; i++) { var s = words[i][0]; for (var k = 0; k < s.length; k++) { var ch = s.charAt(k); n += /[A-Z0-9]/.test(ch) ? 0.74 : /[.,:;!'\-]/.test(ch) ? 0.3 : 0.6; } n += 0.27; }
  var size = Math.min(cap || 150, Math.floor((maxW || 900) / n));
  return line(words, cx, yTop, size, F_KEY, color || CLAY);
}
function arcPts(cx, cy, r, a0, a1, n) { var p = []; for (var i = 0; i <= n; i++) { var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }
function quad(p0, p1, p2, t) { var a = 1 - t; return [a * a * p0[0] + 2 * a * t * p1[0] + t * t * p2[0], a * a * p0[1] + 2 * a * t * p1[1] + t * t * p2[1]]; }
function gridPaper(name, x, y, w, h, cell, color, op, driftX, driftY) { // lines slide forever (seamless: shift mod cell)
  var L = CMP.layers.addShape(); L.name = name;
  var gv = L.property("Contents").addProperty("ADBE Vector Group"), v = gv.property("Contents").addProperty("ADBE Vector Shape - Rect"); v.property("Size").setValue([2, h + cell * 2]);
  gv.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(color);
  var rv = gv.property("Contents").addProperty("ADBE Vector Filter - Repeater"); rv.property("Copies").setValue(Math.ceil(w / cell) + 3); rv.property("Transform").property("Position").setValue([cell, 0]);
  var gh = L.property("Contents").addProperty("ADBE Vector Group"), hh = gh.property("Contents").addProperty("ADBE Vector Shape - Rect"); hh.property("Size").setValue([w + cell * 2, 2]);
  gh.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(color);
  var rh = gh.property("Contents").addProperty("ADBE Vector Filter - Repeater"); rh.property("Copies").setValue(Math.ceil(h / cell) + 3); rh.property("Transform").property("Position").setValue([0, cell]);
  tr(L, "Opacity").setValue(op);
  tr(L, "Position").expression = "[" + x + " + (time*" + driftX + ") % " + cell + " - " + cell + ", " + y + " + (time*" + driftY + ") % " + cell + " - " + cell + "]";
  return L;
}
function barcode(x, y, w, h, color) {
  var L = CMP.layers.addShape(); L.name = "barcode";
  var specs = [[3, 9, 22], [5, 17, 12], [2, 6, 33], [4, 23, 9]];
  for (var i = 0; i < specs.length; i++) {
    var g = L.property("Contents").addProperty("ADBE Vector Group"), r = g.property("Contents").addProperty("ADBE Vector Shape - Rect"); r.property("Size").setValue([specs[i][0], h]);
    g.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(color);
    var rp = g.property("Contents").addProperty("ADBE Vector Filter - Repeater"); rp.property("Copies").setValue(specs[i][2]); rp.property("Transform").property("Position").setValue([specs[i][1], 0]);
    g.property("Transform").property("Position").setValue([i * 3, 0]);
  }
  tr(L, "Anchor Point").setValue([0, 0]); tr(L, "Position").setValue([x, y]);
  kf(tr(L, "Scale"), [[0, [0, 100]], [14, [100, 100]]]);
  tr(L, "Opacity").expression = "85-10*Math.abs(Math.sin(time*9))*Math.sin(time*3)";
  return L;
}
function labelText(str, x, yTop, size, color, op, o) { var L = text(str, x, yTop, size, F_SMALL, color, null, { left: !!(o && o.left), tracking: 60, drift: 0, dy: 0, name: "label " + str.substr(0, 14) }); tr(L, "Opacity").setValue(op); return L; }
function crops(color) { // four crop ticks drawn on at the start
  var P = [[[60, 150], [60, 110], [100, 110]], [[1020, 150], [1020, 110], [980, 110]], [[60, 1770], [60, 1810], [100, 1810]], [[1020, 1770], [1020, 1810], [980, 1810]]];
  for (var i = 0; i < 4; i++) { var s = stroke("crop tick " + (i + 1), P[i], color, 3, 2 + i * 2, 10); tr(s, "Opacity").setValue(45); }
}
function hairline(name, p0, p1, color, op, kfs) { var s = stroke(name, [p0, p1], color, 2, 0, 24); tr(s, "Opacity").setValue(op); if (kfs) kf(tr(s, "Position"), kfs, "inout"); return s; }
function boxFrame(name, x, y, w, h, fr, outFr, color) { // dashed-look bounding box with square handles that snaps in (editor UI motif)
  var L = CMP.layers.addShape(); L.name = name;
  var g = L.property("Contents").addProperty("ADBE Vector Group"), r = g.property("Contents").addProperty("ADBE Vector Shape - Rect"); r.property("Size").setValue([w, h]);
  var sk = g.property("Contents").addProperty("ADBE Vector Graphic - Stroke"); sk.property("Color").setValue(color); sk.property("Stroke Width").setValue(3);
  var hp = [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2], [0, -h / 2], [0, h / 2], [-w / 2, 0], [w / 2, 0]];
  for (var i = 0; i < hp.length; i++) {
    var gh = L.property("Contents").addProperty("ADBE Vector Group"), q = gh.property("Contents").addProperty("ADBE Vector Shape - Rect"); q.property("Size").setValue([i < 4 ? 20 : 14, i < 4 ? 20 : 14]); q.property("Position").setValue(hp[i]);
    gh.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(WHITE);
    var s2 = gh.property("Contents").addProperty("ADBE Vector Graphic - Stroke"); s2.property("Color").setValue(color); s2.property("Stroke Width").setValue(3);
  }
  tr(L, "Position").setValue([x, y]);
  kf(tr(L, "Scale"), [[fr, [112, 112]], [fr + 10, [100, 100]]]);
  kf(tr(L, "Opacity"), [[fr, 0], [fr + 6, 90], [outFr, 90], [outFr + 8, 0]], "lin");
  return L;
}
function brackets(x, y, w, h, len, color, fr, d) { // corner brackets that draw on
  var P = [[[x, y + len], [x, y], [x + len, y]], [[x + w - len, y], [x + w, y], [x + w, y + len]], [[x, y + h - len], [x, y + h], [x + len, y + h]], [[x + w - len, y + h], [x + w, y + h], [x + w, y + h - len]]];
  for (var i = 0; i < 4; i++) stroke("bracket " + (i + 1), P[i], color, 5, fr + i * 2, d || 10);
}
function sfx(file, fr, v) { // audio lives on the main timeline, in the SFX bin
  var M = item(MAIN), L = M.layers.add(foot(file, "SFX")); L.name = "sfx " + file.replace(/\.(wav|mp3)/, "");
  L.startTime = Math.max(0, fr) / FPS; var db = 20 * Math.log(v) / Math.LN10 + 3;
  L.property("Audio").property("Audio Levels").setValue([db, db]); L.moveToEnd(); return L;
}

// ---- a scene: precomp from S[n]-12 to S[n+1]+12 (crossfade overlap), cut onto the main timeline with a soft push-in
function scene(n, name) {
  SCN = n; BASE = Math.max(0, S[n] - 12);
  var endF = n < NSC - 1 ? S[n + 1] + 12 : TOTAL, dur = (endF - BASE) / FPS;
  CMP = app.project.items.addComp("S0" + (n + 1) + " " + name, 1080, 1920, 1, dur, FPS);
  CMP.parentFolder = folder("Scenes"); CMP.bgColor = PAPER;
  var M = item(MAIN), L = M.layers.add(CMP); L.startTime = BASE / FPS; L.name = CMP.name;
  // cut: dissolve in 12 f (not on the first scene), dissolve out over the next scene's first 16 f, push-in 2.2 %/s
  var op = L.property("Transform").property("Opacity"), sc = L.property("Transform").property("Scale");
  if (n > 0) { op.setValueAtTime(0 + BASE / FPS, 0); op.setValueAtTime((BASE + 12) / FPS, 100); }
  if (n < NSC - 1) { op.setValueAtTime((endF - 16) / FPS, 100); op.setValueAtTime(endF / FPS, 0); }
  sc.setValueAtTime(BASE / FPS, [n > 0 ? 103 : 100, n > 0 ? 103 : 100]); sc.setValueAtTime((BASE + 14) / FPS, [100, 100]);
  var g = 100 + Math.min(13, 3.2 * (dur - 14 / FPS)); sc.setValueAtTime(endF / FPS, [g, g]); SL = L; SBASE = BASE; SRATE = (g - 100) / (dur - 14 / FPS);
  try { var e = [new KeyframeEase(0, 85), new KeyframeEase(0, 85), new KeyframeEase(0, 85)]; sc.setTemporalEaseAtKey(2, e, [new KeyframeEase(0, 20), new KeyframeEase(0, 20), new KeyframeEase(0, 20)]); } catch (x) {}
  return CMP;
}
// camera punch: a short scale bump riding on the push-in, lands on a key word (use ~3 per scene max)
var SL, SBASE, SRATE;
function punch(fr, amt) { var sc = SL.property("Transform").property("Scale"), v = function (f) { return 100 + SRATE * Math.max(0, f - SBASE - 14) / FPS; };
  sc.setValueAtTime((fr - 2) / FPS, [v(fr - 2), v(fr - 2)]); sc.setValueAtTime((fr + 2) / FPS, [v(fr + 2) + amt, v(fr + 2) + amt]); sc.setValueAtTime((fr + 12) / FPS, [v(fr + 12), v(fr + 12)]); }
// idle bob so a settled hero never stops (amp px, period s)
function idle(L, amp, per, ph) { tr(L, "Position").expression = "v=value; [v[0]+" + (amp * 0.5).toFixed(1) + "*Math.sin(time*" + (6.283 / (per * 1.3)).toFixed(3) + "+" + (ph || 0) + "), v[1]+" + amp + "*Math.sin(time*" + (6.283 / per).toFixed(3) + "+" + (ph || 0) + ")]"; return L; }
function show(fr) { var M = item(MAIN); M.openInViewer(); M.time = fr / FPS; }
