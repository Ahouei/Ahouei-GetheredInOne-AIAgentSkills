#!/bin/bash
# rebuild the whole project in the live EffectCraft GUI (bridge 9877): new project -> saveAs -> software renderer -> steps 0..8 -> -1.6 dB on all audio layers
cd "$(dirname "$0")"; CLI="/c/Program Files/ArtCraft/EffectCraft/effectcraft-cli.exe"
cat words.js lib.jsx scenes.jsx > all.jsx
"$CLI" exec file.newProject --bridge 9877 >/dev/null; "$CLI" exec file.saveAs --bridge 9877 --params '{"path":"D:/Desktop/videostudio/projects/2026-12-inventions-first-virus/ec/the-first-virus.ecproj"}' >/dev/null; "$CLI" exec file.projectSettings --bridge 9877 --params '{"renderer":"software"}' >/dev/null
for n in 0 1 2 3 4 5 6 7 8; do { cat all.jsx; echo "step($n); app.project.save();"; } > live_step.jsx; "$CLI" script --bridge 9877 live_step.jsx 2>&1 | tail -1; sleep 2; done
"$CLI" script --bridge 9877 lower.jsx 2>&1 | tail -1
