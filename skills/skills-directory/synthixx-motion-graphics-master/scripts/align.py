#!/usr/bin/env python3
"""Word-align narration with faster-whisper without changing the source audio.

When a script is supplied, line timestamps are built from matched word timestamps,
not from assumed word counts. Unmatched spoken/script words remain visible in the
alignment report; missing script words fail by default rather than receiving fake
timestamps.
"""
import argparse
import difflib
import json
import re
import sys
from pathlib import Path

TOKEN_RE = re.compile(r"[\w’'-]+", flags=re.UNICODE)


def norm(s):
    return re.sub(r"[^\w]+", "", str(s).lower(), flags=re.UNICODE)


def script_tokens(lines):
    tokens = []
    for line_index, line in enumerate(lines):
        for token in TOKEN_RE.findall(line):
            tokens.append({"text": token, "line_index": line_index})
    return tokens


def join_split(transcribed, script_words):
    """Merge neighbours the voice said apart when together they spell one hyphenated script word ("open source" ->
    "open-source"); the merged word spans both timings."""
    joined = {norm(x) for x in script_words if "-" in x}
    out, i = [], 0
    while i < len(transcribed):
        for n in (3, 2):
            part = transcribed[i:i + n]
            if len(part) == n and "".join(norm(x.get("text", "")) for x in part) in joined:
                out.append({**part[0], "text": "-".join(str(x.get("text", "")).strip() for x in part), "end": part[-1]["end"]})
                i += n
                break
        else:
            out.append(transcribed[i])
            i += 1
    return out


def align_words(transcribed, script_words=None):
    """Restore script spelling only for normalized exact matches; never hide mispronunciation."""
    if not script_words:
        return [dict(w) for w in transcribed]
    out = [dict(w) for w in join_split(transcribed, script_words)]
    left = [norm(w.get("text", "")) for w in out]
    right = [norm(x) for x in script_words]
    matcher = difflib.SequenceMatcher(a=left, b=right, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for i, j in zip(range(i1, i2), range(j1, j2)):
                out[i]["text"] = script_words[j]
    return out


def align_script(transcribed, lines):
    """Return exact token matches, honest line ranges, and unmatched token diagnostics."""
    tokens = script_tokens(lines)
    transcribed = join_split(transcribed, [t["text"] for t in tokens])
    left = [norm(w.get("text", "")) for w in transcribed]
    right = [norm(t["text"]) for t in tokens]
    matcher = difflib.SequenceMatcher(a=left, b=right, autojunk=False)
    matched = {}
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for audio_i, script_i in zip(range(i1, i2), range(j1, j2)):
                matched[script_i] = audio_i

    aligned_audio = [dict(w) for w in transcribed]
    for script_i, audio_i in matched.items():
        aligned_audio[audio_i]["text"] = tokens[script_i]["text"]
        aligned_audio[audio_i]["script_line"] = tokens[script_i]["line_index"] + 1

    line_rows = []
    for line_index, line in enumerate(lines):
        audio_indices = [
            matched[i] for i, token in enumerate(tokens)
            if token["line_index"] == line_index and i in matched
        ]
        if audio_indices:
            starts = [float(transcribed[i]["start"]) for i in audio_indices]
            ends = [float(transcribed[i]["end"]) for i in audio_indices]
            line_rows.append({
                "text": line,
                "start": round(min(starts), 4),
                "end": round(max(ends), 4),
                "matched_words": len(audio_indices),
            })
        else:
            line_rows.append({
                "text": line,
                "start": None,
                "end": None,
                "matched_words": 0,
            })

    matched_audio = set(matched.values())
    missing = [tokens[i]["text"] for i in range(len(tokens)) if i not in matched]
    extra = [
        str(transcribed[i].get("text", ""))
        for i in range(len(transcribed))
        if i not in matched_audio
    ]
    report = {
        "script_word_count": len(tokens),
        "matched_script_words": len(matched),
        "missing_script_words": missing,
        "unmatched_transcribed_words": extra,
        "coverage": round(len(matched) / max(1, len(tokens)), 4),
    }
    return aligned_audio, line_rows, report


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("audio")
    p.add_argument("--script")
    p.add_argument("-o", "--output", default="words.json")
    p.add_argument("--model", default="base")
    p.add_argument("--language", default="en")
    p.add_argument("--allow-missing-script-words", action="store_true",
                   help="write partial alignment with null line times instead of failing")
    p.add_argument("--selfcheck", action="store_true")
    a = p.parse_args()

    if a.selfcheck:
        assert norm("Synthixx,") == "synthixx"
        exact, exact_lines, exact_report = align_script(
            [{"text": "hello", "start": 0.1, "end": 0.3},
             {"text": "there", "start": 0.4, "end": 0.6},
             {"text": "Anna", "start": 0.8, "end": 1.0},
             {"text": "arrived", "start": 1.1, "end": 1.4}],
            ["Hello there.", "Anna arrived."]
        )
        assert exact[0]["text"] == "Hello" and exact_lines[1]["start"] == 0.8
        assert exact_report["coverage"] == 1.0 and not exact_report["missing_script_words"]
        mismatch, mismatch_lines, mismatch_report = align_script(
            [{"text": "Hello", "start": 0.1, "end": 0.3},
             {"text": "Ana", "start": 0.8, "end": 1.0},
             {"text": "arrived", "start": 1.1, "end": 1.4}],
            ["Hello.", "Anna arrived."]
        )
        assert mismatch[1]["text"] == "Ana"
        assert mismatch_report["missing_script_words"] == ["Anna"]
        assert mismatch_lines[1]["start"] == 1.1
        repeated, repeated_lines, _ = align_script(
            [{"text": "go", "start": 0.0, "end": 0.1},
             {"text": "go", "start": 0.4, "end": 0.5}],
            ["Go.", "Go."]
        )
        assert repeated_lines[0]["start"] == 0.0 and repeated_lines[1]["start"] == 0.4
        print("PASS align.py selfcheck")
        return

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("Install faster-whisper to align audio: pip install faster-whisper")

    audio = Path(a.audio)
    if not audio.is_file():
        sys.exit(f"Audio not found: {audio}")
    script_lines = (
        [line.strip() for line in Path(a.script).read_text(encoding="utf-8").splitlines() if line.strip()]
        if a.script else []
    )
    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(
        str(audio), language=a.language, word_timestamps=True, vad_filter=False
    )
    words = []
    segment_lines = []
    for seg in segments:
        segment_words = []
        for word in (seg.words or []):
            item = {
                "text": word.word.strip(),
                "start": round(float(word.start), 4),
                "end": round(float(word.end), 4),
            }
            words.append(item)
            segment_words.append(item)
        if segment_words:
            segment_lines.append({
                "text": seg.text.strip(),
                "start": segment_words[0]["start"],
                "end": segment_words[-1]["end"],
            })
    if not words:
        sys.exit("No word timestamps returned; source audio was not modified.")

    result = {"words": words, "lines": segment_lines}
    if script_lines:
        aligned, lines, report = align_script(words, script_lines)
        result = {"words": aligned, "lines": lines, "alignment": report}
        print(
            f"Alignment coverage: {report['matched_script_words']}/"
            f"{report['script_word_count']} script words "
            f"({report['coverage']:.0%})"
        )
        if report["missing_script_words"]:
            print("MISSING script words: " + ", ".join(report["missing_script_words"]))
            if not a.allow_missing_script_words:
                sys.exit("Alignment incomplete; audio may not match the supplied script. "
                         "Fix the narration or pass --allow-missing-script-words for a partial file.")
        if report["unmatched_transcribed_words"]:
            print("Unmatched audio words: " + ", ".join(report["unmatched_transcribed_words"]))

    output = Path(a.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Aligned {len(words)} audio words -> {output}; original audio unchanged")


if __name__ == "__main__":
    main()
