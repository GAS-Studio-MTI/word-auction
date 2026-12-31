#!/usr/bin/env python3
"""Offline rebuild of the bundled English clips. No downloads or network access.

Requires numpy, onnxruntime, soundfile >= 0.13 with MP3 support, and a local
Supertonic 3 snapshot. Run this file without arguments to render missing clips.
Use --check to check all clips, or --force desert dessert to replace a subset.
"""
import argparse
import io
import json
import re
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
DEST = HERE / "local"
CACHE = Path.home() / ".cache/huggingface/hub/models--Supertone--supertonic-3/snapshots"
RATE = 44100
STEPS = 9
# The prompt, seed and pace affect stress even for a single word. Keep the
# noun "desert" with first-syllable stress, and the verb "estimate" with /eɪt/.
READINGS = {
    "desert": ("Desert", 42, .94),
    "dessert": ("dessert", 42, .94),
    "compel": ("Compel", 12, .88),
    "deter": ("Deter", 12, .91),
    "estimate": ("Estim-ate", 42, .94),
    "fleeting": ("fleeting", 42, .94),
    "imply": ("imply", 42, .94),
    "receipt": ("receipt", 42, .94),
    "reject": ("reject", 42, .94),
    "supplant": ("supplant", 42, .94),
}


def words():
    entries = {word for word, _ in json.loads((HERE / "base.json").read_text(encoding="utf-8"))}
    if not entries or any(not re.fullmatch("[a-zA-Z]+", w) for w in entries):
        raise ValueError("Unexpected headword format")
    return {w.lower() for w in entries}


class Speaker:
    """Single-word inference with the four local Supertonic 3 ONNX graphs."""

    def __init__(self, model, *, encoder_only=False):
        import onnxruntime as ort

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 3
        opts.inter_op_num_threads = 1
        opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
        base = model / "onnx"
        names = ("duration_predictor", "text_encoder")
        if not encoder_only:
            names += ("vector_estimator", "vocoder")
        self.graphs = {
            name: ort.InferenceSession(str(base / (name + ".onnx")), opts,
                                       providers=["CPUExecutionProvider"])
            for name in names
        }
        self.index = json.loads((base / "unicode_indexer.json").read_text())
        style = json.loads((model / "voice_styles/F1.json").read_text())
        self.ttl = np.asarray(style["style_ttl"]["data"], np.float32)
        self.dp = np.asarray(style["style_dp"]["data"], np.float32)
        cfg = json.loads((base / "tts.json").read_text())
        if cfg["ae"]["sample_rate"] != RATE:
            raise ValueError("Expected the Supertonic 3 sample rate")
        scale = cfg["ttl"]["chunk_compress_factor"]
        self.hop = cfg["ae"]["base_chunk_size"] * scale
        self.channels = cfg["ttl"]["latent_dim"] * scale

    def run(self, name, **inputs):
        return self.graphs[name].run(None, inputs)[0]

    def speak(self, text, seed=42, speed=0.94):
        tagged = f"<en>{text}.</en>"
        ids = np.array([[self.index[ord(c)] for c in tagged]], np.int64)
        mask = np.ones((1, 1, len(tagged)), np.float32)
        duration = self.run("duration_predictor", text_ids=ids, text_mask=mask,
                            style_dp=self.dp)[0] / speed
        emb = self.run("text_encoder", text_ids=ids, text_mask=mask, style_ttl=self.ttl)
        length = int(np.ceil(duration * RATE / self.hop))
        latent = np.random.RandomState(seed).randn(1, self.channels, length).astype(np.float32)
        latent_mask = np.ones((1, 1, length), np.float32)
        for step in range(STEPS):
            latent = self.run(
                "vector_estimator", noisy_latent=latent, text_emb=emb,
                style_ttl=self.ttl, text_mask=mask, latent_mask=latent_mask,
                current_step=np.array([step], np.float32), total_step=np.array([STEPS], np.float32)
            )
        return self.run("vocoder", latent=latent)[0]


def bounds(wave):
    # 5 ms RMS windows preserve unvoiced fricatives and quiet final stops.
    frame = RATE // 200
    level = np.sqrt(np.mean(wave[:len(wave)//frame*frame].reshape(-1, frame)**2, axis=1))
    active = np.flatnonzero(level > max(1e-5, level.max() * 0.012))
    if not len(active):
        raise ValueError("Silent clip")
    return active[0] * frame, (active[-1] + 1) * frame


def encode(wave, compression=.83):
    start, end = bounds(wave)
    wave = wave[max(0, start - int(RATE * .025)):end + int(RATE * .060)].copy()
    fade = np.linspace(0, 1, int(.008 * RATE))
    wave[:len(fade)] *= fade
    wave[-len(fade):] *= fade[::-1]
    wave *= min(.82 / np.max(np.abs(wave)), .128 / np.sqrt(np.mean(wave**2)))
    handle = io.BytesIO()
    sf.write(handle, wave, RATE, format="MP3", compression_level=compression, bitrate_mode="CONSTANT")
    return handle.getvalue()


def validate(data):
    wave, rate = sf.read(io.BytesIO(data), dtype="float32")
    start, end = bounds(wave)
    rms = np.sqrt(np.mean(wave**2))
    if (rate != RATE or wave.ndim != 1 or not .22 < len(wave)/rate < 1.9
            or not .035 < rms < .2 or not np.max(np.abs(wave)) < 1):
        raise ValueError(f"Unexpected audio, length={len(wave)/rate:.3f}, rms={rms:.4f}")
    return len(wave)/rate, start/rate, (len(wave) - end)/rate, rms


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, help="Supertonic 3 snapshot directory")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("words", nargs="*")
    args = parser.parse_args()
    allowed = words()
    targets = set(args.words) or allowed
    if not targets <= allowed:
        parser.error(f"Unrecognized words: {targets - allowed}")
    speaker = None
    stats = []
    total = 0
    for i, word in enumerate(sorted(targets), 1):
        path = DEST / f"{word}.mp3"
        if not args.check and (args.force or not path.exists()):
            if speaker is None:
                model = args.model or next(CACHE.glob("*/onnx/tts.json")).parents[1]
                speaker = Speaker(model)
                DEST.mkdir(exist_ok=True)
            reading = READINGS.get(word, (word.capitalize(), 42, .94))
            data = encode(speaker.speak(*reading))
            validate(data)
            path.write_bytes(data)
            print(f"[{i}/{len(targets)}] {word}  {len(data)} bytes", flush=True)
        data = path.read_bytes()
        total += len(data)
        stats.append(validate(data))
    print(f"{len(stats)} words, {total} bytes. Seconds, leading silence, tail, and RMS:")
    print(np.round(np.percentile(stats, [0, 50, 100], axis=0), 4))


if __name__ == "__main__":
    main()
