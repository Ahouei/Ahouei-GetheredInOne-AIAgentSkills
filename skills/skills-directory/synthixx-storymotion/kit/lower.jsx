var DB = -1.6, cnt = 0;
function adj(p) {
  function f(v) { return (v instanceof Array) ? [v[0] + DB, v[1] + DB] : v + DB; }
  if (p.numKeys > 0) { for (var k = 1; k <= p.numKeys; k++) p.setValueAtKey(k, f(p.keyValue(k))); }
  else p.setValue(f(p.value));
}
for (var i = 1; i <= app.project.numItems; i++) {
  var c = app.project.item(i); if (!(c instanceof CompItem)) continue;
  for (var j = 1; j <= c.numLayers; j++) { var L = c.layer(j); if (L.hasAudio) { var p = L.property("Audio").property("Audio Levels"); if (p) { adj(p); cnt++; } } }
}
app.project.save(); writeLn("lowered " + cnt);
