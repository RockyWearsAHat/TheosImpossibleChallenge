#!/usr/bin/env python3
"""
State-linear UUID solver.

Workflow:
1) Enumerate seeds for weak PRNG models.
2) Keep seeds whose first generated UUID matches the known UUID.
3) From each matched state, linearly generate UUID #2..#N.
4) Try each candidate against the OpenSSL AES-256-CBC file.
"""

from __future__ import annotations

import argparse
import dataclasses
import multiprocessing as mp
import os
import subprocess
import sys
from typing import Callable, Iterable, List, Sequence


KNOWN_UUID = "15041508-fd38-4eda-bc1d-7b74e4738cd9"
ENC_FILE = "impossible-challenge.txt.enc"


def uuid_to_bytes(uuid_text: str) -> List[int]:
    hex_text = uuid_text.replace("-", "")
    if len(hex_text) != 32:
        raise ValueError(f"Invalid UUID length: {uuid_text}")
    return [int(hex_text[i : i + 2], 16) for i in range(0, 32, 2)]


def apply_uuid_v4_mask(raw: Sequence[int]) -> List[int]:
    out = list(raw[:16])
    out[6] = (out[6] & 0x0F) | 0x40
    out[8] = (out[8] & 0x3F) | 0x80
    return out


def bytes_to_uuid(masked: Sequence[int]) -> str:
    hex_text = "".join(f"{x:02x}" for x in masked[:16])
    return (
        f"{hex_text[0:8]}-"
        f"{hex_text[8:12]}-"
        f"{hex_text[12:16]}-"
        f"{hex_text[16:20]}-"
        f"{hex_text[20:32]}"
    )


def printable_ratio(blob: bytes) -> float:
    if not blob:
        return 0.0
    sample = blob[: min(400, len(blob))]
    good = 0
    for b in sample:
        if b in (9, 10, 13) or 32 <= b <= 126:
            good += 1
    return good / len(sample)


def try_decrypt_with_kdf(enc_path: str, password: str, kdf_mode: str) -> tuple[bool, bytes, str]:
    cmd = [
        "openssl",
        "enc",
        "-aes-256-cbc",
        "-d",
        "-salt",
        "-in",
        enc_path,
        "-pass",
        f"pass:{password}",
    ]

    # Gist command omitted -pbkdf2, so legacy EVP_BytesToKey mode is likely.
    if kdf_mode == "pbkdf2":
        cmd.append("-pbkdf2")

    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=False)
    if proc.returncode != 0:
        return False, b"", proc.stderr.decode("utf-8", errors="ignore")

    out = proc.stdout
    if len(out) < 8:
        return False, out, "short output"

    ratio = printable_ratio(out)
    if ratio < 0.65:
        return False, out, f"low printable ratio: {ratio:.2f}"

    return True, out, ""


def try_decrypt(enc_path: str, password: str, kdf_mode: str) -> tuple[bool, bytes, str]:
    if kdf_mode in ("legacy", "pbkdf2"):
        return try_decrypt_with_kdf(enc_path, password, kdf_mode)

    if kdf_mode == "auto":
        ok, out, reason = try_decrypt_with_kdf(enc_path, password, "legacy")
        if ok:
            return True, out, "legacy"
        ok2, out2, reason2 = try_decrypt_with_kdf(enc_path, password, "pbkdf2")
        if ok2:
            return True, out2, "pbkdf2"
        return False, b"", f"legacy={reason}; pbkdf2={reason2}"

    return False, b"", f"unsupported kdf mode: {kdf_mode}"


class XorShift32:
    def __init__(self, seed: int):
        self.x = seed & 0xFFFFFFFF
        if self.x == 0:
            self.x = 0xA341316C

    def next_u32(self) -> int:
        x = self.x
        x ^= (x << 13) & 0xFFFFFFFF
        x ^= (x >> 17) & 0xFFFFFFFF
        x ^= (x << 5) & 0xFFFFFFFF
        self.x = x & 0xFFFFFFFF
        return self.x


class LcgGlibc:
    def __init__(self, seed: int):
        self.s = seed & 0xFFFFFFFF

    def next_u32(self) -> int:
        self.s = (1103515245 * self.s + 12345) & 0xFFFFFFFF
        return self.s


class Mulberry32:
    def __init__(self, seed: int):
        self.s = seed & 0xFFFFFFFF

    def next_u32(self) -> int:
        self.s = (self.s + 0x6D2B79F5) & 0xFFFFFFFF
        z = self.s
        z = (z ^ (z >> 15)) * (z | 1)
        z &= 0xFFFFFFFF
        z ^= z + (((z ^ (z >> 7)) * (z | 61)) & 0xFFFFFFFF)
        z &= 0xFFFFFFFF
        return (z ^ (z >> 14)) & 0xFFFFFFFF


def extract_be_word_stream(next_u32: Callable[[], int], nbytes: int) -> List[int]:
    out: List[int] = []
    while len(out) < nbytes:
        w = next_u32()
        out.extend([(w >> 24) & 0xFF, (w >> 16) & 0xFF, (w >> 8) & 0xFF, w & 0xFF])
    return out[:nbytes]


def extract_le_word_stream(next_u32: Callable[[], int], nbytes: int) -> List[int]:
    out: List[int] = []
    while len(out) < nbytes:
        w = next_u32()
        out.extend([w & 0xFF, (w >> 8) & 0xFF, (w >> 16) & 0xFF, (w >> 24) & 0xFF])
    return out[:nbytes]


@dataclasses.dataclass(frozen=True)
class ModelSpec:
    name: str
    ctor: Callable[[int], object]
    extractor: Callable[[Callable[[], int], int], List[int]]


MODELS: Sequence[ModelSpec] = (
    ModelSpec("xorshift32_be", XorShift32, extract_be_word_stream),
    ModelSpec("xorshift32_le", XorShift32, extract_le_word_stream),
    ModelSpec("lcg_glibc_be", LcgGlibc, extract_be_word_stream),
    ModelSpec("lcg_glibc_le", LcgGlibc, extract_le_word_stream),
    ModelSpec("mulberry32_be", Mulberry32, extract_be_word_stream),
    ModelSpec("mulberry32_le", Mulberry32, extract_le_word_stream),
)


@dataclasses.dataclass
class Match:
    model_name: str
    seed: int


def model_first_uuid_matches(model: ModelSpec, seed: int, target: Sequence[int]) -> bool:
    gen = model.ctor(seed)
    raw = model.extractor(getattr(gen, "next_u32"), 16)
    masked = apply_uuid_v4_mask(raw)
    return masked == list(target)


def worker_seed_scan(args: tuple[ModelSpec, int, int, Sequence[int]]) -> List[Match]:
    model, start, end, target = args
    found: List[Match] = []
    for seed in range(start, end):
        if model_first_uuid_matches(model, seed, target):
            found.append(Match(model.name, seed))
    return found


def find_seed_matches(
    target_uuid_bytes: Sequence[int],
    models: Sequence[ModelSpec],
    seed_start: int,
    seed_end: int,
    workers: int,
    chunk_size: int,
) -> List[Match]:
    jobs: List[tuple[ModelSpec, int, int, Sequence[int]]] = []
    for model in models:
        s = seed_start
        while s < seed_end:
            e = min(seed_end, s + chunk_size)
            jobs.append((model, s, e, target_uuid_bytes))
            s = e

    found: List[Match] = []
    with mp.Pool(processes=workers) as pool:
        for i, part in enumerate(pool.imap_unordered(worker_seed_scan, jobs), start=1):
            if part:
                found.extend(part)
            if i % 40 == 0:
                print(f"  scanned {i}/{len(jobs)} chunks, seed matches so far: {len(found)}", flush=True)
    return found


def replay_and_attack(
    matches: Sequence[Match],
    max_linear_steps: int,
    target_uuid_bytes: Sequence[int],
    enc_path: str,
    kdf_mode: str,
) -> int:
    tested = 0
    for m in matches:
        model = next(x for x in MODELS if x.name == m.model_name)
        gen = model.ctor(m.seed)

        # First UUID must be exact; confirm and advance once.
        first_raw = model.extractor(getattr(gen, "next_u32"), 16)
        if apply_uuid_v4_mask(first_raw) != list(target_uuid_bytes):
            continue

        for step in range(1, max_linear_steps + 1):
            raw = model.extractor(getattr(gen, "next_u32"), 16)
            cand = bytes_to_uuid(apply_uuid_v4_mask(raw))
            tested += 1
            ok, out, reason = try_decrypt(enc_path, cand, kdf_mode)
            if ok:
                print("\n=== SUCCESS ===")
                print(f"model={m.model_name} seed={m.seed} step={step}")
                print(f"password={cand}")
                print(f"kdf_mode={reason}")
                print("decrypted-preview:")
                print(out[:800].decode("utf-8", errors="replace"))
                return 0
            if tested % 2000 == 0:
                print(f"  tested {tested} replay candidates", flush=True)
    print(f"No decrypt success after {tested} replay candidates.")
    return 1


def parse_args() -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Recover weak PRNG seed from known UUID #1 and linearly replay candidates.")
    ap.add_argument("--known-uuid", default=KNOWN_UUID)
    ap.add_argument("--enc-file", default=ENC_FILE)
    ap.add_argument("--seed-start", type=int, default=0)
    ap.add_argument("--seed-end", type=int, default=10_000_000)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 4) - 1))
    ap.add_argument("--chunk-size", type=int, default=200_000)
    ap.add_argument("--max-linear-steps", type=int, default=2048)
    ap.add_argument("--kdf-mode", choices=["legacy", "pbkdf2", "auto"], default="auto")
    return ap.parse_args()


def main() -> int:
    args = parse_args()

    target = uuid_to_bytes(args.known_uuid)
    if not os.path.exists(args.enc_file):
        print(f"Encrypted file missing: {args.enc_file}", file=sys.stderr)
        return 2

    print("Searching seed space for models:")
    print("  " + ", ".join(m.name for m in MODELS))
    print(f"seed range: [{args.seed_start}, {args.seed_end})")
    print(f"workers: {args.workers}, chunk-size: {args.chunk_size}")
    print(f"kdf mode: {args.kdf_mode}")

    matches = find_seed_matches(
        target_uuid_bytes=target,
        models=MODELS,
        seed_start=args.seed_start,
        seed_end=args.seed_end,
        workers=args.workers,
        chunk_size=args.chunk_size,
    )

    print(f"\nSeed matches found: {len(matches)}")
    if matches:
        preview = ", ".join(f"{m.model_name}:{m.seed}" for m in matches[:10])
        print(f"first matches: {preview}")
    else:
        print("No model/seed in range generated UUID #1 exactly under v4 masking.")
        return 1

    return replay_and_attack(
        matches=matches,
        max_linear_steps=args.max_linear_steps,
        target_uuid_bytes=target,
        enc_path=args.enc_file,
        kdf_mode=args.kdf_mode,
    )


if __name__ == "__main__":
    raise SystemExit(main())
