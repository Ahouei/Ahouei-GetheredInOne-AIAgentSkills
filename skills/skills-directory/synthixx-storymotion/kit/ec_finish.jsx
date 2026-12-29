// ec_finish.jsx: premium add-ons for ec_kit.jsx (EffectCraft 0.26, software renderer). Concatenate AFTER ec_kit.jsx:
//   words.js + ec_kit.jsx + ec_finish.jsx + build.jsx. Tested 2026-12-13 (grain / vignette / sweep / 3D camera / fonts).
// 1) FONTS: a text layer only takes a font when font + fontFamily + fontStyle are ALL set (else it silently falls back to Inter).
//    Installed: Bahnschrift (Bold Condensed / SemiBold Condensed = DIN caps), Playfair Display (Medium Italic...), JetBrains Mono (Regular),
//    Poppins (Medium / Bold / ExtraBold), Sora, Impact, Inter. NOT installed: Oswald, Instrument Serif, Anton.
var SPEC_KEY = { f: "Bahnschrift", s: "Bold Condensed" }, SPEC_SET = { f: "Playfair Display", s: "Medium Italic" }, SPEC_MONO = { f: "JetBrains Mono", s: "Regular" };
function setFont(L, spec) { var st = L.property("Source Text"), d = st.value; d.font = spec.f; d.fontFamily = spec.f; d.fontStyle = spec.s; st.setValue(d); return L; }

// 2) 3D CAMERA: only layers with threeDLayer = true are moved by it; 2D layers (screen-fixed type, UI) stay put. Default zoom 1500, so
//    z = -1500 shows the z = 0 plane 1:1 and zz(1.2) = a 20 % push-in. keys = [[globalFrame, [x, y, z], [poiX, poiY]], ...]
//    Keep type 2D (zoomed 3D type overflows the frame); cut-outs/props go 3D and sit at different z for parallax.
function zz(zf) { return -1500 / zf; }
function camera3d(keys) {
  var C = CMP.layers.addCamera("Cam", [540, 960]), P = C.property("Transform").property("Position"), I = C.property("Transform").property("Point of Interest");
  for (var i = 0; i < keys.length; i++) { P.setValueAtTime(T(keys[i][0]), keys[i][1]); I.setValueAtTime(T(keys[i][0]), [keys[i][2][0], keys[i][2][1], 0]); }
  for (var k = 1; k <= P.numKeys; k++) { try { P.setTemporalEaseAtKey(k, [new KeyframeEase(0, 70), new KeyframeEase(0, 70), new KeyframeEase(0, 70)], [new KeyframeEase(0, 40), new KeyframeEase(0, 40), new KeyframeEase(0, 40)]); } catch (e) { } }
  return C;
}
// 3) FINISH LAYER on the main comp (top layer): film grain + vignette + one slow light sweep. Call once at the end of step(0)/after all scenes,
//    then moveToBeginning(). amount: grain intensity (0.3-0.6 premium, > 0.8 is dirty).
function finish(M, amount, sweepFrames) {
  var A = M.layers.addSolid([1, 1, 1], "FINISH grain+vignette+sweep", 1080, 1920, 1); A.adjustmentLayer = true; var E = A.property("Effects");
  var g = E.addProperty("ec.noise.addgrain"); g.property("Tweaking").property("Intensity").setValue(amount || 0.45); g.property("Color").property("Monochromatic").setValue(1);
  E.addProperty("ec.stylize.ccvignette").property("Amount").setValue(35);
  var s = E.addProperty("ec.generate.cclightsweep"); s.property("Width").setValue(700); s.property("Edge Intensity").setValue(0); s.property("Shape").setValue(1); s.property("Sweep Intensity").setValue(30); // wide + soft: the default is a hard thin bar
  var c = s.property("Center"); c.setValueAtTime(0, [-200, 400]); c.setValueAtTime((sweepFrames || 240) / FPS, [1280, 1500]);
  A.moveToBeginning(); return A;
}
// 4) LOOP: the last scene must END on the camera/pose of the first scene's START frame (camera3d keys equal), and the last voice line has
//    to end on an unfinished word or question so the first line completes it. Check: render frame 0 and frame TOTAL-1 side by side.
