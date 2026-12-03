#!/usr/bin/env python3
"""
Generate natural-sounding MP3 files for every phrase of the "phrases" widget.

For each topic folder that contains a phrases.json, this script:
  1. Collects the English text of every phrase (phrases.json, phrases.es.json) and of every
     speaking practice text (speaking.json: medium and hard levels).
  2. Synthesizes it with Piper (neural TTS, runs locally) into a WAV file.
  3. Encodes the WAV as a small MP3 with GStreamer (lamemp3enc).
  4. Saves it in <topic>/audio/<slug>-<hash>.mp3 and writes the "audio" field
     into both phrases.json and phrases.es.json.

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


def file_name(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:50].rstrip("-")
    digest = hashlib.sha1(text.encode("utf-8")).hexdigest()[:6]
    return f"{slug}-{digest}.mp3"


def synthesize(text: str, target: Path, piper: str, model: str, bitrate: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "phrase.wav"
        subprocess.run(
            [piper, "--model", model, "--output_file", str(wav), "--sentence_silence", "0.15"],
            input=text.encode("utf-8"),
            check=True,
            capture_output=True,
        )
        subprocess.run(
            [
                "gst-launch-1.0", "-q",
                "filesrc", f"location={wav}", "!", "wavparse", "!", "audioconvert", "!", "audioresample",
                "!", "lamemp3enc", "target=bitrate", f"bitrate={bitrate}", "cbr=true",
                "!", "id3v2mux", "!", "filesink", f"location={target}",
            ],
            check=True,
            capture_output=True,
        )


def items(book: dict) -> list[dict]:
    """Every entry with an "en" text: phrases (phrases.json) or speaking texts (speaking.json)."""
    if "groups" in book:
        return [p for g in book["groups"] for p in g["phrases"]]
    return [*book.get("medium", []), *book.get("hard", [])]


def process_topic(topic: Path, args: argparse.Namespace) -> tuple[int, int]:
    names = ("phrases.json", "phrases.es.json", "speaking.json")
    files = [f for f in (topic / n for n in names) if f.exists()]
    books = {f: json.loads(f.read_text(encoding="utf-8")) for f in files}
    audio_dir = topic / "audio"
    audio_dir.mkdir(exist_ok=True)

    created, reused, used = 0, 0, set()
    for book in books.values():
        for phrase in items(book):
            name = file_name(phrase["en"])
            target = audio_dir / name
            if target.exists() and not args.force:
                reused += 1 if name not in used else 0
            else:
                print(f"  🔊 {phrase['en'][:80]}")
                synthesize(phrase["en"], target, args.piper, args.model, args.bitrate)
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
    print(f"\n✅ Done: {total_created} generated, {total_reused} reused.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
