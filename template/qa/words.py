# Word timings for the voice-over -> words.js (window.WORDS = [{w, s, e}]), the clock the whole film runs on.
#   pip install faster-whisper      (free, runs locally; the model downloads once on first use)
#   python qa/words.py audio/vo.wav [language]      language defaults to "en"
import sys, json
from faster_whisper import WhisperModel
m = WhisperModel("small.en" if (len(sys.argv) < 3 or sys.argv[2] == "en") else "small", device="cpu", compute_type="int8")
lang = sys.argv[2] if len(sys.argv) > 2 else "en"
segs, _ = m.transcribe(sys.argv[1], language=lang, word_timestamps=True, beam_size=5)
W = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
open("words.js", "w", encoding="utf8").write("// word timings of audio/vo.wav (faster-whisper, small.en)\nwindow.WORDS = " + json.dumps(W) + ";\n")
print(len(W), "words"); print(" ".join(f"{w['w']}@{w['s']}" for w in W))
