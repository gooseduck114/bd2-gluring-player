"""Shared paths and a minimal protobuf wire-format reader for the export tools.

All intermediate files go to tools/out/ (git-ignored); the player's inputs go to public/story/ (git-ignored).
Override the work folder with the GLURING_WORK environment variable.
"""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = Path(os.environ.get('GLURING_WORK', ROOT / 'tools/out'))
DEC = WORK / 'design-decoded'
STORY = ROOT / 'public/story'


def decode(b):
    """Split one protobuf message into (field number, value) pairs; values stay raw (int or bytes)."""
    i = 0
    out = []

    def read():
        nonlocal i
        n = s = 0
        while True:
            a = b[i]
            i += 1
            n |= (a & 127) << s
            if not a & 128:
                return n
            s += 7
    while i < len(b):
        k = read()
        t = k & 7
        k >>= 3
        if t == 0:
            v = read()
        elif t == 2:
            n = read()
            v = b[i:i + n]
            i += n
        elif t == 1:
            v = b[i:i + 8]
            i += 8
        elif t == 5:
            v = b[i:i + 4]
            i += 4
        else:
            raise ValueError(t)
        out.append((k, v))
    return out
