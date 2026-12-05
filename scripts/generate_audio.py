#!/usr/bin/env python3
"""
Generate natural-sounding MP3 files for every phrase of the "phrases" widget.

For each topic folder that contains a phrases.json, this script:
  1. Collects the English text of every phrase (phrases.json, phrases.es.json), of every
     speaking practice text (speaking.json: medium and hard levels) and of every line of the
     interview simulations (interview-*.json). Interview lines said by the candidate use a
     second, deeper voice (the same model with its pitch lowered by GStreamer).
  2. Synthesizes it with Piper (neural TTS, runs locally) into a WAV file.
  3. Encodes the WAV as a small MP3 with GStreamer (lamemp3enc).
  4. Saves it in <topic>/audio/<slug>-<hash>.mp3 and writes the "audio" field
     into both phrases.json and phrases.es.json.

It also voices the English lessons (lessons/<id>/lesson.json): every object marked with
"say": true gets an "audio" path relative to the content folder. If the same text already
has an MP3 anywhere in the content (for example a phrase of a Linux topic), that file is
reused; otherwise a new one is created in lessons/<id>/audio/.

Existing MP3 files are reused (the file name depends on the text), so you can
run it again after adding phrases and only the new ones are generated.

Requirements:
  - Piper binary: https://github.com/rhasspy/piper/releases (piper_linux_x86_64.tar.gz)
  - A Piper voice, e.g. en_US-ljspeech-high (public domain):
    https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ljspeech/high
  - GStreamer with the "lamemp3enc" element (gst-launch-1.0)

Usage:
  python3 scripts/generate_audio.py --piper /path/to/piper --model /path/to/en_US-ljspeech-high.onnx
"""

import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

CONTENT_DIR = Path(__file__).resolve().parent.parent / "public" / "content"


# Voices: "default" is the model as is; "deep" lowers the pitch (candidate in the interviews).
VOICES = {
    "default": {"length_scale": "1.0", "pitch": None},
    "deep": {"length_scale": "1.03", "pitch": "0.8"},
}


def file_name(text: str, voice: str = "default") -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:50].rstrip("-")
    key = text if voice == "default" else f"{voice}:{text}"
    digest = hashlib.sha1(key.encode("utf-8")).hexdigest()[:6]
    return f"{slug}-{digest}.mp3"


def synthesize(text: str, target: Path, piper: str, model: str, bitrate: int, voice: str = "default") -> None:
    settings = VOICES[voice]
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "phrase.wav"
        subprocess.run(
            [piper, "--model", model, "--output_file", str(wav), "--sentence_silence", "0.15",
             "--length_scale", settings["length_scale"]],
            input=text.encode("utf-8"),
            check=True,
            capture_output=True,
        )
        pitch = ["!", "pitch", f"pitch={settings['pitch']}", "!", "audioconvert"] if settings["pitch"] else []
        subprocess.run(
            [
                "gst-launch-1.0", "-q",
                "filesrc", f"location={wav}", "!", "wavparse", "!", "audioconvert", *pitch, "!", "audioresample",
                "!", "lamemp3enc", "target=bitrate", f"bitrate={bitrate}", "cbr=true",
                "!", "id3v2mux", "!", "filesink", f"location={target}",
            ],
            check=True,
            capture_output=True,
        )


def items(book: dict) -> list[dict]:
    """Every entry with an "en" text: phrases, speaking texts or interview lines."""
    if "groups" in book:
        return [p for g in book["groups"] for p in g["phrases"]]
    if "steps" in book:
        return [s for s in book["steps"] if s.get("en")]
    return [*book.get("medium", []), *book.get("hard", [])]


def voice_of(entry: dict) -> str:
    return "deep" if entry.get("who") == "candidate" else "default"


def process_topic(topic: Path, args: argparse.Namespace) -> tuple[int, int]:
    names = ("phrases.json", "phrases.es.json", "speaking.json")
    files = [f for f in (topic / n for n in names) if f.exists()] + sorted(topic.glob("interview-*.json"))
    books = {f: json.loads(f.read_text(encoding="utf-8")) for f in files}
    audio_dir = topic / "audio"
    audio_dir.mkdir(exist_ok=True)

    created, reused, used = 0, 0, set()
    for book in books.values():
        for phrase in items(book):
            voice = voice_of(phrase)
            name = file_name(phrase["en"], voice)
            target = audio_dir / name
            if target.exists() and not args.force:
                reused += 1 if name not in used else 0
            else:
                print(f"  🔊 {'🧔 ' if voice == 'deep' else ''}{phrase['en'][:80]}")
                synthesize(phrase["en"], target, args.piper, args.model, args.bitrate, voice)
                created += 1
            used.add(name)
            phrase["audio"] = f"audio/{name}"

    for f, book in books.items():
        f.write_text(json.dumps(book, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Remove audio files that no phrase uses anymore
    for mp3 in audio_dir.glob("*.mp3"):
        if mp3.name not in used:
            mp3.unlink()
            print(f"  🗑  removed unused {mp3.name}")

    return created, reused


def speakable(node) -> list[dict]:
    """Every dict marked with "say": true inside a lesson, at any depth."""
    found = []
    if isinstance(node, dict):
        if node.get("say") and node.get("en"):
            found.append(node)
        for value in node.values():
            found += speakable(value)
    elif isinstance(node, list):
        for value in node:
            found += speakable(value)
    return found


def process_lessons(args: argparse.Namespace) -> tuple[int, int]:
    existing = {mp3.name: mp3.relative_to(CONTENT_DIR).as_posix() for mp3 in CONTENT_DIR.glob("**/audio/*.mp3")}
    created = reused = 0
    for lesson_file in sorted(CONTENT_DIR.glob("lessons/*/lesson.json")):
        lesson_dir = lesson_file.parent
        print(f"📚 {lesson_dir.relative_to(CONTENT_DIR)}")
        lesson = json.loads(lesson_file.read_text(encoding="utf-8"))
        audio_dir = lesson_dir / "audio"
        audio_dir.mkdir(exist_ok=True)
        own = set()
        for item in speakable(lesson):
            name = file_name(item["en"])
            local = audio_dir / name
            if name in existing and not existing[name].startswith(f"lessons/{lesson_dir.name}/"):
                item["audio"] = existing[name]
                reused += 1
                continue
            if not local.exists() or args.force:
                print(f"  🔊 {item['en'][:80]}")
                synthesize(item["en"], local, args.piper, args.model, args.bitrate)
                created += 1
            else:
                reused += 1
            own.add(name)
            item["audio"] = local.relative_to(CONTENT_DIR).as_posix()
        lesson_file.write_text(json.dumps(lesson, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        for mp3 in audio_dir.glob("*.mp3"):
            if mp3.name not in own:
                mp3.unlink()
                print(f"  🗑  removed unused {mp3.name}")
    return created, reused


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--piper", required=True, help="Path to the piper executable")
    parser.add_argument("--model", required=True, help="Path to the .onnx voice model")
    parser.add_argument("--bitrate", type=int, default=48, help="MP3 bitrate in kbps (default 48)")
    parser.add_argument("--force", action="store_true", help="Regenerate files that already exist")
    args = parser.parse_args()

    topics = sorted({p.parent for p in CONTENT_DIR.glob("**/phrases.json")})
    if not topics:
        print("No phrases.json found.")
        return 1

    total_created = total_reused = 0
    for topic in topics:
        print(f"📁 {topic.relative_to(CONTENT_DIR)}")
        created, reused = process_topic(topic, args)
        total_created += created
        total_reused += reused
    created, reused = process_lessons(args)
    total_created += created
    total_reused += reused
    print(f"\n✅ Done: {total_created} generated, {total_reused} reused.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
