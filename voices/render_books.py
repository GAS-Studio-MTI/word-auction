#!/usr/bin/env python3
"""Render and verify the English book pack. No network or credentials needed."""

import argparse
import io
import json
import re
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from readings import reading
from render_local import CACHE, HERE, RATE, STEPS, Speaker, bounds, encode, words

PARTS = [HERE / f"books-{i:02d}.bin" for i in range(14)]
SPEED = 0.94
BATCH = 16
DEFAULT_CACHE = Path.home() / ".cache" / "auction-voices" / "supertonic3-f1-v1"


def book_words():
    js = (HERE.parent / "books.js").read_text(encoding="utf8")
    payload = json.loads(re.search(r"const payload=(\[.*?\]);\nconst cache=", js, re.DOTALL)[1])
    return {row.split("|", 1)[0].strip().lower() for book in payload for row in book.splitlines()}


def targets():
    return {w: reading(w) for w in sorted(book_words() - words())}


def check(data, key):
    wave, sr = sf.read(io.BytesIO(data), dtype="float32")
    if sr != RATE or wave.ndim != 1 or not np.isfinite(wave).all():
        raise ValueError("Bad MP3")
    start, end = bounds(wave)
    dur = len(wave) / sr
    rms = float(np.sqrt(np.mean(wave**2)))
    peak = float(np.max(np.abs(wave)))
    if not (
        0.20 < dur < 3.9
        and 0.033 < rms < 0.195
        and peak < 1
        and start < sr * 0.12
        and len(wave) - end < sr * 0.18
    ):
        raise ValueError(f"{key}: {dur:.3f}s RMS {rms:.3f} peak {peak:.3f}")
    return dur, rms, peak


def clip_path(cache, key):
    if not re.fullmatch("[a-zéç -]+", key):
        raise ValueError("Unexpected key: " + key)
    return cache / key[0] / (key + ".mp3")


def save(cache, key, wave):
    data = encode(wave, compression=0.88)
    check(data, key)
    path = clip_path(cache, key)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(data)
    tmp.replace(path)


def render(model, cache, pending, fast):
    speaker = Speaker(model, encoder_only=fast)
    if fast:
        from fast_voice import synthesize

        batches = synthesize(speaker, model, pending, STEPS, SPEED, BATCH)
    else:
        batches = ([(key, speaker.speak(text, 42, SPEED))] for key, text in pending.items())
    started = time.monotonic()
    retry = []
    count = 0
    for batch in batches:
        for key, wave in batch:
            try:
                save(cache, key, wave)
            except ValueError as err:
                print("retry", key, err, flush=True)
                retry.append(key)
        count += len(batch)
        if (
            count // 100 > (count - len(batch)) // 100
            or count == len(batch)
            or count == len(pending)
        ):
            elapsed = time.monotonic() - started
            print(
                f"{count}/{len(pending)} after {elapsed:.1f}s, {count / elapsed:.2f} clips/s",
                flush=True,
            )
    if retry and fast:
        speaker = Speaker(model)
    for key in retry:
        for seed, speed in [(12, 0.87), (3, 0.92), (84, 0.83)]:
            try:
                save(cache, key, speaker.speak(pending[key], seed, speed))
                break
            except ValueError as err:
                print("retry", key, err, flush=True)
        else:
            print("failed", key, flush=True)


def sense_prompts():
    # The first reading is the default. Only the alternate keys require
    # additional entries in the pack. The 188 standalone headwords stay intact.
    base = words()
    for word, rows in json.loads((HERE / "senses.json").read_text()).items():
        for i, (_, _, *prompt) in enumerate(rows):
            if i or word not in base:
                key = f"{word}~{i}" if i else word
                yield key, word + str(i), prompt


def render_senses(model, cache):
    cache.mkdir(exist_ok=True, parents=True)
    speaker = None
    files = {}
    for key, name, prompt in sense_prompts():
        path = cache / (name + ".mp3")
        spec = path.with_suffix(".txt")
        if not (path.exists() and spec.exists() and spec.read_text() == str(prompt)):
            if speaker is None:
                speaker = Speaker(model or next(CACHE.glob("*/onnx/tts.json")).parents[1])
            data = encode(speaker.speak(*prompt), compression=0.88)
            check(data, key)
            path.write_bytes(data)
            spec.write_text(str(prompt))
            print("Rendered", key, flush=True)
        files[key] = path
    return files


def save_pack(files):
    # The header specifies each clip's length in bytes. Keep the existing
    # pack intact if any file is missing, malformed, or fails quality checks.
    entries = [(key, path.stat().st_size) for key, path in sorted(files.items())]
    tmp = HERE / "books.bin.tmp"
    try:
        with tmp.open("wb") as f:
            f.write(json.dumps(entries, separators=(",", ":")).encode() + b"\n")
            for key, size in entries:
                data = files[key].read_bytes()
                if len(data) != size:
                    raise ValueError("Clip changed during build: " + key)
                check(data, key)
                f.write(data)
        # Split only after validating every clip. Store the same stream as the Node builder reads.
        width = (tmp.stat().st_size + len(PARTS) - 1) // len(PARTS)
        with tmp.open("rb") as stream:
            for part in PARTS:
                part.with_suffix(".bin.tmp").write_bytes(stream.read(width))
        for part in PARTS:
            part.with_suffix(".bin.tmp").replace(part)
    finally:
        tmp.unlink(missing_ok=True)
        for part in PARTS:
            part.with_suffix(".bin.tmp").unlink(missing_ok=True)


def verify():
    expected = set(targets()).union(key for key, _, _ in sense_prompts())
    stats = []
    with io.BytesIO(b"".join(p.read_bytes() for p in PARTS)) as f:
        for key, size in json.loads(f.readline()):
            if key not in expected or not 800 < size < 150000:
                raise ValueError("Unexpected entry: " + key)
            expected.remove(key)
            data = f.read(size)
            if len(data) != size:
                raise ValueError("Truncated clip: " + key)
            stats.append(check(data, key))
        if f.read(1) or expected:
            raise ValueError(f"Unexpected trailing bytes or missing keys: {len(expected)}")
    book_count = len(stats)
    for key in words():
        stats.append(check((HERE / "local" / (key + ".mp3")).read_bytes(), key))
    print(f"{book_count} book clips + {len(words())} base clips = {len(stats)} valid MP3s")
    print(f"Total duration {np.sum(stats, axis=0)[0]:.2f}s")
    print("Duration / RMS / peak (min, median, max):")
    print(np.round(np.percentile(stats, [0, 50, 100], axis=0), 5))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--model", type=Path)
    parser.add_argument("--mlx", action="store_true", help="Batch inference on Apple Silicon")
    parser.add_argument("--check", action="store_true", help="Decode and validate every packed MP3")
    args = parser.parse_args()
    if not args.check:
        files = render_senses(args.model, args.cache / "senses")
        pending = {}
        for key, text in targets().items():
            if key in files:
                continue
            files[key] = clip_path(args.cache, key)
            if not files[key].exists():
                pending[key] = text
        print(f"{len(files)} book clips beyond base set, {len(pending)} pending", flush=True)
        if pending:
            model = args.model or next(CACHE.glob("*/onnx/tts.json")).parents[1]
            render(model, args.cache, pending, args.mlx)
        save_pack(files)
    verify()


if __name__ == "__main__":
    main()
