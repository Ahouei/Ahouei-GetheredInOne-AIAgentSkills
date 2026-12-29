// ec_core.jsx: generic EffectCraft builder core for storymotion looks (EffectCraft 0.26, software renderer).
// Optional: var PFX = "<prefix for scene comp names>" (default = MAIN without "LOOK ", first 10 chars).
// Define BEFORE including: var MAIN = "<main comp name>", DIR = "<abs path to cut-outs with trailing slash>", W = [["word", start, end], ...] (lowercase,
// no punctuation), TOTAL (frames), S = [scene start frames], NSC. A look file adds LOOK constants + ground() + step(n).
// All coordinates are on the 1080x1920 frame; frames are GLOBAL (30 fps). Text y = top of the CAPITALS (cap height measured per face).
var FPS = 30;
function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
var WHITE = [1, 1, 1], BLACK = [0, 0, 0];
function at(word, nth) { nth = nth || 0; var n = 0; for (var i = 0; i < W.length; i++) if (W[i][0] === word) { if (n === nth) return Math.round(W[i][1] * FPS); n++; } throw new Error("word " + word + " #" + nth + " not found"); }
var WP = 0; // sequential pointer: spoken("Why do some") -> [["Why",f],["do",f],["some",f]] in script order (punctuation-proof)
function spoken(str) {
  var ws = str.split(/\s+/), out = [];
  for (var k = 0; k < ws.length; k++) { var n = ws[k].toLowerCase().replace(/[^a-z0-9]/g, ""), skip = 0; while (WP < W.length && W[WP][0] !== n) { WP++; skip++; } if (WP >= W.length || skip > 4) throw new Error("spoken: '" + ws[k] + "' not found near word " + WP); out.push([ws[k], Math.round(W[WP][1] * FPS)]); WP++; }
  return out;
}
function item(name) { for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name === name) return app.project.item(i); return null; }
function folder(name) { return item(name) || app.project.items.addFolder(name); }
function foot(file, bin) { var f = item(file); if (f) return f; f = app.project.importFile(new ImportOptions(new File(DIR + file))); f.parentFolder = folder(bin || "Images"); return f; }
var CMP, BASE = 0, SL, SBASE, SRATE;
function T(fr) { return (fr - BASE) / FPS; }
function tr(L, n) { return L.property("Transform").property(n); }
function E(n, inf) { var a = []; for (var d = 0; d < n; d++) a.push(new KeyframeEase(0, inf)); return a; }
// keyframes: kf(prop, [[frame, value], ...], ease) ease: "out" (fast start, soft stop, default) | "inout" | "lin" | "in" (slow start, fast end: exits)
function kf(prop, keys, ease) {
  ease = ease || "out"; for (var i = 0; i < keys.length; i++) prop.setValueAtTime(T(keys[i][0]), keys[i][1]);
  if (ease === "lin") return prop;
  var v = prop.value, dims = (prop.matchName === "ADBE Position" || !(v instanceof Array)) ? 1 : v.length;
  var inI = ease === "out" ? 88 : ease === "in" ? 20 : 66, outI = ease === "out" ? 18 : ease === "in" ? 88 : 66;
  for (var k = 1; k <= prop.numKeys; k++) { try { prop.setTemporalEaseAtKey(k, E(dims, inI), E(dims, outI)); } catch (e) { } }
  return prop;
}
// ---- text. face = {f: family, s: style} (all three of font/fontFamily/fontStyle must be set or EffectCraft silently falls back to Inter)
function fontify(L, face, size, color, o) {
  var st = L.property("Source Text"), d = st.value; o = o || {};
  d.fontSize = size; d.fillColor = color; d.applyStroke = false; d.font = face.f; d.fontFamily = face.f; d.fontStyle = face.s; d.tracking = o.track || 0;
  d.justification = o.left ? ParagraphJustification.LEFT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY; st.setValue(d);
}
var _cap = {};
function capOf(face) { var k = face.f + "/" + face.s; if (_cap[k]) return _cap[k]; var L = CMP.layers.addText("H"); fontify(L, face, 100, WHITE); var r = L.sourceRectAtTime(0, false); L.remove(); _cap[k] = Math.max(0.6, Math.min(0.9, -r.top / 100)); return _cap[k]; }
function textW(str, size, face, track) { var L = CMP.layers.addText(str); fontify(L, face, 100, WHITE, { track: track }); var w = L.sourceRectAtTime(0, false).width; L.remove(); return w * size / 100; }
function fit(str, face, maxW, cap, track) { return Math.min(cap, Math.floor(maxW / textW(str, 100, face, track) * 100)); }
// entry: settles in o.dur (default 10 f: references settle in 8-12), fast-out, from an offset + scale + blur; the layer keeps its final position
function enter(L, fr, o) {
  o = o || {}; var d = o.dur || 10, P = tr(L, "Position").value, Sc = tr(L, "Scale").value, dx = o.dx || 0, dy = o.dy === undefined ? 30 : o.dy;
  if (dx || dy) kf(tr(L, "Position"), [[fr, [P[0] + dx, P[1] + dy]], [fr + d, [P[0], P[1]]]]);
  if (o.from !== 1) { var f = o.from || 0.94; kf(tr(L, "Scale"), [[fr, [Sc[0] * f, Sc[1] * f]], [fr + d, [Sc[0], Sc[1]]]]); }
  var op = tr(L, "Opacity").value; kf(tr(L, "Opacity"), [[fr, 0], [fr + (o.fade || 8), op]], "lin");
  if (o.blur !== 0) { var b = L.property("Effects").addProperty("ADBE Gaussian Blur 2"); b.name = "Entry blur"; b.property("Repeat Edge Pixels").setValue(0); kf(b.property("Blurriness"), [[fr, o.blur || 12], [fr + d, 0]]); }
  return L;
}
function text(str, x, yTop, size, face, color, fr, o) {
  o = o || {}; var L = CMP.layers.addText(str); fontify(L, face, size, color, o); L.name = (o.name || str).substr(0, 28);
  tr(L, "Position").setValue([x, yTop + size * capOf(face)]);
  if (o.expr) { L.property("Source Text").expression = o.expr; L.motionBlur = false; }
  if (o.op !== undefined) tr(L, "Opacity").setValue(o.op);
  if (o.rot) tr(L, "Rotation").setValue(o.rot);
  if (fr !== null && fr !== undefined) enter(L, fr, { dy: o.dy === undefined ? 14 : o.dy, from: o.from || 0.97, blur: o.blur === undefined ? 7 : o.blur, dur: o.dur || 9, dx: o.dx });
  return L;
}
// a spoken line: one layer per word, centred as a whole (or left at cx when o.left). words = [[str, frame, color?], ...] (use spoken()).
// o.ghost: the whole line appears at 30 % on its first word, each word lights up to 100 % on its own frame (references: grey -> ink as spoken)
function line(words, cx, yTop, size, face, color, o) {
  o = o || {}; var Ls = [], ws = [], total = 0, gap = size * (o.gap === undefined ? 0.26 : o.gap);
  for (var k = 0; k < words.length; k++) { var L = CMP.layers.addText(words[k][0]); fontify(L, face, size, words[k][2] || color, o); L.name = words[k][0].substr(0, 20); var r = L.sourceRectAtTime(0, false); tr(L, "Anchor Point").setValue([r.left, 0]); ws.push(r.width); total += r.width + (k ? gap : 0); Ls.push(L); }
  var x = o.left ? cx : cx - total / 2, base = yTop + size * capOf(face);
  for (var k = 0; k < Ls.length; k++) {
    tr(Ls[k], "Position").setValue([x, base]); var fr = words[k][1] - 2;
    if (o.ghost) { var f0 = words[0][1] - 10; enter(Ls[k], f0, { dy: o.dy === undefined ? 10 : o.dy, dur: 9, blur: 6, from: 0.97 }); kf(tr(Ls[k], "Opacity"), [[f0, 0], [f0 + 8, 30], [fr, 30], [fr + 4, 100]], "lin"); }
    else enter(Ls[k], fr, { dy: o.dy === undefined ? 12 : o.dy, dx: o.dx || 0, dur: o.dur || 8, blur: o.blur === undefined ? 6 : o.blur, from: o.from || 0.97 });
    x += ws[k] + gap;
  }
  return Ls;
}
// KEY word(s): reveal "pull" (over-scaled + blurred pulls back to size), "blur" (blur 14 -> 0 + scale 1.18 -> 1), "letters" (typed, rate letters/s), "slide" (from the side), "pop" (0.6 -> 1.06 -> 1)
function key(str, cx, yTop, size, face, color, fr, o) {
  o = o || {}; var mode = o.reveal || "blur", L;
  if (mode === "letters") { L = text(str, cx, yTop, size, face, color, null, { track: o.track, left: o.left, op: o.op, name: str, expr: "var s=" + JSON.stringify(str) + "; var n=Math.max(0,Math.min(s.length,Math.floor((time-" + T(fr) + ")*" + (o.rate || 22) + ")+1))); s.substr(0,n)" }); kf(tr(L, "Opacity"), [[fr, 0], [fr + 2, 100]], "lin"); return L; }
  L = text(str, cx, yTop, size, face, color, null, { track: o.track, left: o.left, op: o.op, name: str });
  if (mode === "blur") enter(L, fr, { dy: 0, from: 1 / 1.18, blur: 14, dur: o.dur || 11, fade: 7 });
  else if (mode === "slide") enter(L, fr, { dx: o.dx || 160, dy: 0, from: 1, blur: 18, dur: o.dur || 10 });
  else if (mode === "pull") { kf(tr(L, "Scale"), [[fr, [380, 380]], [fr + 12, [100, 100]]]); kf(tr(L, "Opacity"), [[fr, 0], [fr + 3, 100]], "lin"); var b2 = L.property("Effects").addProperty("ADBE Gaussian Blur 2"); b2.property("Repeat Edge Pixels").setValue(0); kf(b2.property("Blurriness"), [[fr, 60], [fr + 12, 0]]); }
  else if (mode === "pop") { kf(tr(L, "Scale"), [[fr, [60, 60]], [fr + 7, [106, 106]], [fr + 12, [100, 100]]], "inout"); kf(tr(L, "Opacity"), [[fr, 0], [fr + 5, 100]], "lin"); var b = L.property("Effects").addProperty("ADBE Gaussian Blur 2"); b.property("Repeat Edge Pixels").setValue(0); kf(b.property("Blurriness"), [[fr, 10], [fr + 8, 0]]); }
  return L;
}
// ---- shapes
function addFill(g, color) { g.property("Contents").addProperty("ADBE Vector Graphic - Fill").property("Color").setValue(color); }
function addStroke(g, color, w, dash) { var s = g.property("Contents").addProperty("ADBE Vector Graphic - Stroke"); s.property("Color").setValue(color); s.property("Stroke Width").setValue(w); try { s.property("Line Cap").setValue(2); s.property("Line Join").setValue(2); } catch (e) { } if (dash) { try { var d = s.property("Dashes"); d.addProperty("ADBE Vector Stroke Dash 1").setValue(dash); d.addProperty("ADBE Vector Stroke Gap 1").setValue(dash); } catch (e) { } } return s; }
// rect (r = corner radius) or ellipse; anchor "c" centre, "l" left-middle (grow X), "b" bottom-centre (grow Y); o.stroke for outline only
function rect(name, x, y, w, h, r, color, o) {
  o = o || {}; var L = CMP.layers.addShape(); L.name = name; var g = L.property("Contents").addProperty("ADBE Vector Group");
  var s = g.property("Contents").addProperty("ADBE Vector Shape - " + (o.ellipse ? "Ellipse" : "Rect")); s.property("Size").setValue([w, h]); if (!o.ellipse) s.property("Roundness").setValue(r);
  var an = o.anchor || "c"; s.property("Position").setValue(an === "l" ? [w / 2, 0] : an === "b" ? [0, -h / 2] : [0, 0]);
  if (o.stroke) addStroke(g, o.strokeColor || color, o.stroke, o.dash); if (!o.noFill) addFill(g, color);
  tr(L, "Position").setValue([an === "l" ? x : x + w / 2, an === "b" ? y + h : y + h / 2]);
  if (o.op !== undefined) tr(L, "Opacity").setValue(o.op);
  if (o.shadow) shadow(L, 16, 36, 22);
  if (o.fr !== undefined) enter(L, o.fr, { dy: o.dy === undefined ? 20 : o.dy, from: o.from || 0.9, blur: o.blur === undefined ? 6 : o.blur });
  return L;
}
function stroke(name, pts, color, width, fr, d, o) { // open (or closed) path drawn on with Trim Paths; pts in frame coords
  o = o || {}; var L = CMP.layers.addShape(); L.name = name; var g = L.property("Contents").addProperty("ADBE Vector Group");
  var p = g.property("Contents").addProperty("ADBE Vector Shape - Group"), s = new Shape(); s.vertices = pts; s.closed = !!o.closed; p.property("Path").setValue(s);
  addStroke(g, color, width, o.dash); var t = g.property("Contents").addProperty("ADBE Vector Filter - Trim"); kf(t.property("End"), [[fr, 0], [fr + d, 100]]);
  tr(L, "Position").setValue([0, 0]); tr(L, "Anchor Point").setValue([0, 0]); if (o.op !== undefined) tr(L, "Opacity").setValue(o.op); return L;
}
function ringOut(name, x, y, d, color, w, fr, o) { // circle outline that draws itself (o.arc = % drawn), optional spin and dash
  o = o || {}; var L = CMP.layers.addShape(); L.name = name; var g = L.property("Contents").addProperty("ADBE Vector Group");
  g.property("Contents").addProperty("ADBE Vector Shape - Ellipse").property("Size").setValue([d, o.h || d]); addStroke(g, color, w, o.dash);
  var t = g.property("Contents").addProperty("ADBE Vector Filter - Trim"); kf(t.property("End"), [[fr, 0], [fr + (o.dur || 22), o.arc || 100]], "inout");
  tr(L, "Position").setValue([x, y]); if (o.op !== undefined) tr(L, "Opacity").setValue(o.op); if (o.spin) tr(L, "Rotation").expression = "time*" + o.spin; return L;
}
function soft(L, blur) { var b = L.property("Effects").addProperty("ADBE Gaussian Blur 2"); b.property("Blurriness").setValue(blur); try { b.property("Repeat Edge Pixels").setValue(0); } catch (e) { } return L; }
function blobLight(name, x, y, w, h, color, blur, op, o) { // soft light shape (window pane, glow, bloom); o.add = additive blend
  o = o || {}; var L = rect(name, x - w / 2, y - h / 2, w, h, o.r || 0, color, { ellipse: !!o.ellipse, op: op }); soft(L, blur); if (o.add) { try { L.blendingMode = BlendingMode.ADD; } catch (e) { } } return L;
}
function shadow(L, dist, softness, op, color, dir) { var d = L.property("Effects").addProperty("ADBE Drop Shadow"); d.name = "Contact shadow"; d.property("Shadow Color").setValue(color || [0.24, 0.16, 0.08, 1]); d.property("Opacity").setValue(op || 26); d.property("Direction").setValue(dir === undefined ? 180 : dir); d.property("Distance").setValue(dist || 18); d.property("Softness").setValue(softness || 44); }
// radial (shape 2) or linear (shape 1) gradient ground: a solid with Gradient Ramp. a = [x,y] start (colour c1), b = [x,y] end (colour c2)
function ramp(name, c1, c2, a, b, shape, w, h) {
  var L = CMP.layers.addSolid(c1, name, w || 1080, h || 1920, 1); var e = L.property("Effects").addProperty("ec.generate.gradientramp");
  e.property("Start of Ramp").setValue(a); e.property("Start Color").setValue(c1.concat([1])); e.property("End of Ramp").setValue(b); e.property("End Color").setValue(c2.concat([1])); e.property("Ramp Shape").setValue(shape || 2); return L;
}
// cut-out hero. o.treat: "shadow" (default contact shadow) | "duotone" (o.dark / o.light colours) | "none"; anchor = bottom-centre; yTop = top of the picture
function img(file, x, yTop, w, fr, o) {
  o = o || {}; var f = foot(file), L = CMP.layers.add(f), sc = w / f.width * 100, h = f.height * w / f.width; L.name = o.name || file.replace(/\.(png|jpg)$/, "");
  var an = o.anchor || [f.width / 2, f.height]; tr(L, "Anchor Point").setValue(an); tr(L, "Scale").setValue([sc, sc]); tr(L, "Position").setValue([x - w / 2 + an[0] * w / f.width, yTop + an[1] * w / f.width]);
  if (o.treat === "duotone") { var t = L.property("Effects").addProperty("ec.color.tint"); t.property("Map Black To").setValue(o.dark.concat([1])); t.property("Map White To").setValue(o.light.concat([1])); t.property("Amount to Tint").setValue(o.amount || 100); }
  if (o.treat !== "none") shadow(L, o.sd || 22, o.ss || 46, o.so || 26, o.sc, o.sdir);
  if (fr !== null && fr !== undefined) enter(L, fr, { dy: o.dy === undefined ? 40 : o.dy, dx: o.dx, from: o.from || 0.9, dur: o.dur || 11, blur: o.blur });
  return L;
}
function idle(L, amp, per, ph) { tr(L, "Position").expression = "v=value; [v[0]+" + (amp * 0.5).toFixed(1) + "*Math.sin(time*" + (6.283 / (per * 1.3)).toFixed(3) + "+" + (ph || 0) + "), v[1]+" + amp + "*Math.sin(time*" + (6.283 / per).toFixed(3) + "+" + (ph || 0) + ")]"; return L; }
function spin(L, sp) { tr(L, "Rotation").expression = "time*" + sp; return L; }
function sway(L, deg, per) { tr(L, "Rotation").expression = "v=value; v+" + deg + "*Math.sin(time*" + (6.283 / per).toFixed(3) + ")"; return L; }
function moveTo(L, f0, f1, fromPos, toPos, fromSc, toSc) { kf(tr(L, "Position"), [[f0, fromPos], [f1, toPos]], "inout"); kf(tr(L, "Scale"), [[f0, [fromSc, fromSc]], [f1, [toSc, toSc]]], "inout"); }
function fadeOut(L, fr, d) { kf(tr(L, "Opacity"), [[fr - (d || 8), tr(L, "Opacity").value], [fr, 0]], "lin"); }
function flower(name, cx, cy, r, color, petals, speed, op) { // gobo flower: N petals around a centre, slow rotation (shadow-flower look)
  var L = CMP.layers.addShape(); L.name = name; var g = L.property("Contents").addProperty("ADBE Vector Group"), e = g.property("Contents").addProperty("ADBE Vector Shape - Ellipse");
  e.property("Size").setValue([r * 0.55, r]); e.property("Position").setValue([0, -r * 0.5]); addFill(g, color);
  var rp = g.property("Contents").addProperty("ADBE Vector Filter - Repeater"); rp.property("Copies").setValue(petals || 6); rp.property("Transform").property("Rotation").setValue(360 / (petals || 6)); rp.property("Transform").property("Position").setValue([0, 0]);
  var c = L.property("Contents").addProperty("ADBE Vector Group"), ce = c.property("Contents").addProperty("ADBE Vector Shape - Ellipse"); ce.property("Size").setValue([r * 0.32, r * 0.32]); addFill(c, color);
  tr(L, "Position").setValue([cx, cy]); tr(L, "Opacity").setValue(op === undefined ? 85 : op); spin(L, speed || 6); L.motionBlur = false; return L;
}
function gridPaper(name, x, y, w, h, cell, color, op, dx, dy) { // lines slide forever (seamless: shift mod cell)
  var L = CMP.layers.addShape(); L.name = name; var gv = L.property("Contents").addProperty("ADBE Vector Group"), v = gv.property("Contents").addProperty("ADBE Vector Shape - Rect"); v.property("Size").setValue([2, h + cell * 2]); addFill(gv, color);
  var rv = gv.property("Contents").addProperty("ADBE Vector Filter - Repeater"); rv.property("Copies").setValue(Math.ceil(w / cell) + 3); rv.property("Transform").property("Position").setValue([cell, 0]);
  var gh = L.property("Contents").addProperty("ADBE Vector Group"), hh = gh.property("Contents").addProperty("ADBE Vector Shape - Rect"); hh.property("Size").setValue([w + cell * 2, 2]); addFill(gh, color);
  var rh = gh.property("Contents").addProperty("ADBE Vector Filter - Repeater"); rh.property("Copies").setValue(Math.ceil(h / cell) + 3); rh.property("Transform").property("Position").setValue([0, cell]);
  tr(L, "Opacity").setValue(op); tr(L, "Position").expression = "[" + x + " + (time*" + dx + ") % " + cell + " - " + cell + ", " + y + " + (time*" + dy + ") % " + cell + " - " + cell + "]"; return L;
}
function crops(color, op) { var P = [[[60, 150], [60, 110], [100, 110]], [[1020, 150], [1020, 110], [980, 110]], [[60, 1770], [60, 1810], [100, 1810]], [[1020, 1770], [1020, 1810], [980, 1810]]]; for (var i = 0; i < 4; i++) stroke("crop tick " + (i + 1), P[i], color, 3, 2 + i * 2, 10, { op: op || 45 }); }
function brackets(x, y, w, h, len, color, fr, d, wd) { var P = [[[x, y + len], [x, y], [x + len, y]], [[x + w - len, y], [x + w, y], [x + w, y + len]], [[x, y + h - len], [x, y + h], [x + len, y + h]], [[x + w - len, y + h], [x + w, y + h], [x + w, y + h - len]]]; for (var i = 0; i < 4; i++) stroke("bracket " + (i + 1), P[i], color, wd || 5, fr + i * 2, d || 10); }
// ---- main comp + scenes. mode: "dissolve" (calm: fade 12 f + 6 % drift), "whip" (diagonal slide + directional blur), "cut" (hard cut), "fade" (long cross-fade, one-take worlds)
function mainComp(bg) { var M = app.project.items.addComp(MAIN, 1080, 1920, 1, TOTAL / FPS, FPS); M.bgColor = bg; M.motionBlur = true; CMP = M; BASE = 0; return M; }
function scene(n, name, mode, o) {
  o = o || {}; var bg = o.bg || BLACK; BASE = Math.max(0, S[n] - 12); var endF = n < NSC - 1 ? S[n + 1] + 12 : TOTAL, dur = (endF - BASE) / FPS;
  var sz = o.size || [1080, 1920]; CMP = app.project.items.addComp((typeof PFX === "string" ? PFX : MAIN.replace("LOOK ", "").substr(0, 10)) + " S0" + (n + 1) + " " + name, sz[0], sz[1], 1, dur, FPS); CMP.parentFolder = folder("Scenes"); CMP.bgColor = bg;
  var M = item(MAIN), L = M.layers.add(CMP); L.startTime = BASE / FPS; L.name = CMP.name; L.motionBlur = true;
  var home = o.pos || [540, 960]; tr(L, "Position").setValue(home); var op = tr(L, "Opacity"), P = tr(L, "Position"), sc = tr(L, "Scale"), dir = (o.dirs || [[-1, -1], [1, 1]])[n % 2], dist = o.dist || 70;
  if (mode === "dissolve" || mode === "fade") {
    if (n > 0) { op.setValueAtTime(BASE / FPS, 0); op.setValueAtTime((BASE + (mode === "fade" ? 18 : 12)) / FPS, 100); }
    if (n < NSC - 1) { op.setValueAtTime((endF - (mode === "fade" ? 18 : 14)) / FPS, 100); op.setValueAtTime(endF / FPS, 0); }
    if (mode === "dissolve") { var c = home; if (n > 0) { P.setValueAtTime(BASE / FPS, [c[0] - dir[0] * dist * 0.8, c[1] - dir[1] * dist * 0.8]); P.setValueAtTime((BASE + 36) / FPS, c); } if (n < NSC - 1) { P.setValueAtTime((endF - 16) / FPS, c); P.setValueAtTime(endF / FPS, [c[0] + dir[0] * dist, c[1] + dir[1] * dist]); } }
  } else if (mode === "whip") {
    var c = home, far = [c[0] + dir[0] * 1300, c[1] + dir[1] * 1500];
    if (n > 0) { P.setValueAtTime(BASE / FPS, [c[0] - dir[0] * 1300, c[1] - dir[1] * 1500]); P.setValueAtTime((BASE + 18) / FPS, c); }
    if (n < NSC - 1) { P.setValueAtTime((endF - 12) / FPS, c); P.setValueAtTime(endF / FPS, far); }
  } else if (mode === "cut") { if (n > 0) { op.setValueAtTime(BASE / FPS, 0); op.setValueAtTime((BASE + 1) / FPS, 100); } if (n < NSC - 1) { op.setValueAtTime((endF - 1) / FPS, 100); op.setValueAtTime(endF / FPS, 0); } }
  if (o.push) { var g = 100 + o.push * dur; sc.setValueAtTime(BASE / FPS, [100, 100]); sc.setValueAtTime(endF / FPS, [g, g]); SL = L; SBASE = BASE; SRATE = o.push; }
  if (mode === "whip") { var bl = L.property("Effects").addProperty("ec.blur.directional"); bl.property("Direction").setValue(o.angle !== undefined ? o.angle : (dir[0] === dir[1] ? 45 : 135)); var bb = bl.property("Blur Length"); bb.setValueAtTime(BASE / FPS, n > 0 ? 90 : 0); bb.setValueAtTime((BASE + 14) / FPS, 0); if (n < NSC - 1) { bb.setValueAtTime((endF - 12) / FPS, 0); bb.setValueAtTime((endF - 2) / FPS, 90); } }
  return CMP;
}
function show(fr) { var M = item(MAIN); M.openInViewer(); M.time = fr / FPS; }
// SFX guard: one sound per SFX_GAP frames at most. Stacked sounds add up and one gets loud (owner complaint 2026-12-13); a film needs ~8 SFX in 30 s, not 38.
var SFX_GAP = 24;
function sfx(file, fr, db) {
  var M = item(MAIN), t = Math.max(0, fr) / FPS;
  for (var i = 1; i <= M.numLayers; i++) { var q = M.layer(i); if (q.name.indexOf("sfx ") === 0 && Math.abs(q.startTime - t) < SFX_GAP / FPS) return null; }
  var L = M.layers.add(foot(file, "SFX")); L.name = "sfx " + file; L.startTime = t; L.property("Audio").property("Audio Levels").setValue([db || -12, db || -12]); L.moveToEnd(); return L;
}
function wp(i) { WP = 0; for (var q = 0; q < W.length; q++) { if (Math.round(W[q][1] * FPS) >= S[i] - 2) { WP = q; break; } } } // start the sequential word pointer at card i
function pill(name, x, y, w, h, color, str, tcolor, size, face, fr) { // rounded pill with a centred label (centre x, top y)
  var b = rect(name, x - w / 2, y, w, h, h / 2, color, { fr: fr, dy: 14, from: 0.85 }); var t = text(str, x, y + h / 2 - size * capOf(face) / 2, size, face, tcolor, fr + 2, { name: name + " text", dy: 8 }); return [b, t];
}
function star4(name, x, y, r, color, speed, op) { // BIG corner blade / 4-point star (cropped by the frame, rotating slowly); never scatter small ones
  var L = CMP.layers.addShape(); L.name = name; var g = L.property("Contents").addProperty("ADBE Vector Group"), st = g.property("Contents").addProperty("ADBE Vector Shape - Star");
  st.property("Type").setValue(1); st.property("Points").setValue(4); st.property("Outer Radius").setValue(r); st.property("Inner Radius").setValue(r * 0.2); addFill(g, color);
  tr(L, "Position").setValue([x, y]); if (op !== undefined) tr(L, "Opacity").setValue(op); spin(L, speed || 8); L.motionBlur = false; return L;
}
function neon(str, x, yTop, size, face, color, fr, o) { // glow type: the word + a blurred additive copy behind it
  o = o || {}; var g = key(str, x, yTop, size, face, color, fr, { reveal: o.reveal || "blur" }); var h = key(str, x, yTop, size, face, color, fr, { reveal: o.reveal || "blur", op: o.gop || 90 }); soft(h, o.glow || 34); try { h.blendingMode = BlendingMode.ADD; } catch (e) { } h.moveToEnd(); return g;
}

// ---- alive objects: build the object (cut-out + anything that must move with it) in a FULL-FRAME precomp, then place it as ONE 3D layer:
// swings in (Y-rotation + rise + scale + blur), then keeps turning (Y/X/Z sway + float) forever. Sway uses GLOBAL time with whole cycles per film
// (so two groups with the same ph match at frame 0 and the last frame = clean loop seam). pivot = [x, y] world point the object turns about (its base centre).
// build() runs with CMP = the precomp, same BASE/frames as the scene, so img()/rect()/text()/kf() work unchanged inside it.
function group(name, build, o) {
  o = o || {}; var outer = CMP, inner = app.project.items.addComp(name, outer.width, outer.height, 1, outer.duration, FPS);
  inner.parentFolder = folder("Objects"); CMP = inner; build(); CMP = outer;
  var G = outer.layers.add(inner), pv = o.pivot, fr = o.fr, d = o.dur || 18, dy = o.dy === undefined ? 60 : o.dy, k = (o.from || 0.8) * 100, tot = TOTAL / FPS, ph = o.ph || 0;
  G.name = name; G.motionBlur = true; G.threeDLayer = true;
  tr(G, "Anchor Point").setValue([pv[0], pv[1], 0]); tr(G, "Position").setValue([pv[0], pv[1], 0]);
  var P = tr(G, "Position"), Sc = tr(G, "Scale"), Y = tr(G, "Y Rotation");
  kf(P, [[fr, [pv[0] + (o.dx || 0), pv[1] + dy, 0]], [fr + d, [pv[0], pv[1], 0]]]);
  kf(Sc, [[fr, [k, k, k]], [fr + d, [100, 100, 100]]]);
  kf(Y, [[fr, o.spin === undefined ? -50 : o.spin], [fr + d + 4, 0]]);
  kf(tr(G, "Opacity"), [[fr, 0], [fr + 8, 100]], "lin");
  var b = G.property("Effects").addProperty("ADBE Gaussian Blur 2"); b.name = "Entry blur"; b.property("Repeat Edge Pixels").setValue(0); kf(b.property("Blurriness"), [[fr, 14], [fr + d, 0]]);
  if (o.shadow !== false) shadow(G, o.sd || 18, o.ss || 50, o.so || 26, o.sc || [0.30, 0.20, 0.10, 1], o.sdir);
  var g = "var t=time+" + (BASE / FPS).toFixed(4) + ";", w = function (n) { return (6.2832 * n / tot).toFixed(5); };
  Y.expression = g + "value+" + (o.ay === undefined ? 12 : o.ay) + "*Math.sin(t*" + w(o.ny || 4) + "+" + ph + ")";
  tr(G, "X Rotation").expression = g + "value+" + (o.ax === undefined ? 4 : o.ax) + "*Math.sin(t*" + w(o.nx || 5) + "+" + (ph + 1.3) + ")";
  tr(G, "Rotation").expression = g + "value+" + (o.az === undefined ? 1.2 : o.az) + "*Math.sin(t*" + w(o.nz || 3) + "+" + (ph + 2.1) + ")";
  P.expression = g + "v=value;[v[0],v[1]+" + (o.fl === undefined ? 7 : o.fl) + "*Math.sin(t*" + w(o.nf || 6) + "+" + (ph + 0.7) + "),v[2]]";
  return G;
}
