"""Word timings for a hook: whisper hears the words, and the saved script supplies the spelling.

Free and local. Whisper's own text is never shown: every caption word comes from the script, and
takes its time from the whisper word it matches. Words whisper missed are spaced between neighbours.
Usage: python3 align.py audio.mp3 script.txt out.json
"""
import json, re, sys, difflib, subprocess
import numpy as np
from faster_whisper import WhisperModel

audio, script_path, out = sys.argv[1:4]
script = open(script_path, encoding="utf-8").read()
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower().replace("’", "'"))

model = WhisperModel("small.en", device="cpu", compute_type="int8")
# ffmpeg decodes the recording to plain samples, so this does not depend on the audio library whisper ships with.
pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", audio, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
samples = np.frombuffer(pcm, dtype=np.float32)
segments, info = model.transcribe(samples, word_timestamps=True, vad_filter=False)
heard = [(norm(w.word), w.start, w.end) for s in segments for w in s.words if norm(w.word)]

# Each script word keeps its punctuation, and knows whether a paragraph ends after it.
words = []
for para in re.split(r"\n\s*\n", script.strip()):
    toks = para.split()
    for i, t in enumerate(toks):
        words.append({"text": t, "key": norm(t), "para_end": i == len(toks) - 1})
words = [w for w in words if w["key"] or w["text"]]

match = difflib.SequenceMatcher(a=[w["key"] for w in words], b=[h[0] for h in heard], autojunk=False)
for a, b, n in match.get_matching_blocks():
    for k in range(n):
        words[a + k]["start"], words[a + k]["end"] = heard[b + k][1], heard[b + k][2]

# Fill the gaps evenly between the nearest timed neighbours.
total = len(samples) / 16000
i = 0
while i < len(words):
    if "start" in words[i]:
        i += 1
        continue
    j = i
    while j < len(words) and "start" not in words[j]:
        j += 1
    left = words[i - 1]["end"] if i > 0 else 0.0
    right = words[j]["start"] if j < len(words) else total
    step = (right - left) / (j - i)
    for k in range(i, j):
        words[k]["start"], words[k]["end"] = left + step * (k - i), left + step * (k - i + 1)
    i = j

matched = sum(1 for a, b, n in match.get_matching_blocks() for _ in range(n))
json.dump({"duration_ms": round(total * 1000), "matched": matched, "of": len(words), 
           "words": [{"text": w["text"], "start": round(w["start"] * 1000), "end": round(w["end"] * 1000), "para_end": w["para_end"]} for w in words]},
          open(out, "w"), ensure_ascii=False)
print(f"{matched}/{len(words)} words matched, {total:.1f}s")
