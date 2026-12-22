# Makes the trailer soundtrack: little sounds synced to the picture (pops, clicks, chimes).
# The marimba groove underneath is off (BACKGROUND_MUSIC = False): only sound effects are used.
# Everything is synthesised here, so there are no licensing questions. Run: python music.py
import numpy as np
import wave
import os

SR = 44100
LEN = 20.0
N = int(SR * LEN)
mix = np.zeros((N, 2))
rng = np.random.default_rng(3)

BACKGROUND_MUSIC = False
BPM = 120
BEAT = 60 / BPM


def note_hz(n):  # n: semitones from A4
    return 440.0 * 2 ** (n / 12)


C5, D5, E5, G5, A5 = 3, 5, 7, 10, 12
C6, D6, E6, G6 = 15, 17, 19, 22
C3, F3, G3, A3 = -21, -16, -14, -12


def add(sig, at, pan=0.0, gain=1.0):
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    mix[i : i + len(sig), 0] += sig * gain * l
    mix[i : i + len(sig), 1] += sig * gain * r


def marimba(freq, dur=0.6, vol=0.3):
    t = np.arange(int(SR * dur)) / SR
    attack = np.minimum(1, t / 0.004)
    s = np.sin(2 * np.pi * freq * t) * np.exp(-t / (dur * 0.35))
    s += 0.25 * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t / 0.05)
    s += 0.05 * np.sin(2 * np.pi * freq * 9.2 * t) * np.exp(-t / 0.02)
    return s * attack * vol


def bass(freq, dur=0.45, vol=0.35):
    t = np.arange(int(SR * dur)) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
    return s * np.exp(-t / 0.22) * np.minimum(1, t / 0.006) * vol


def kick(vol=0.5):
    t = np.arange(int(SR * 0.3)) / SR
    f = 50 + 90 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09) * vol


def shaker(vol=0.06):
    t = np.arange(int(SR * 0.07)) / SR
    n = rng.standard_normal(len(t))
    n = np.diff(n, prepend=0)  # brighter
    return n * np.exp(-t / 0.018) * vol


def clap(vol=0.12):
    t = np.arange(int(SR * 0.18)) / SR
    n = rng.standard_normal(len(t))
    env = np.exp(-t / 0.05) * (1 + 0.6 * np.sin(2 * np.pi * 90 * t) ** 8)
    return np.diff(n, prepend=0) * env * vol


def pop(vol=0.4, f0=500, f1=1100):
    t = np.arange(int(SR * 0.14)) / SR
    f = f0 + (f1 - f0) * np.minimum(1, t / 0.06)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.045) * np.minimum(1, t / 0.003) * vol


def click(vol=0.25):
    t = np.arange(int(SR * 0.03)) / SR
    return np.sin(2 * np.pi * 2200 * t) * np.exp(-t / 0.006) * vol


def whoosh(dur=0.6, vol=0.18):
    t = np.arange(int(SR * dur)) / SR
    n = rng.standard_normal(len(t))
    k = np.convolve(n, np.ones(30) / 30, mode="same")
    env = np.sin(np.pi * t / dur) ** 2
    return (n - k) * env * vol


# ---- the groove ----
melody = [C6, E6, G5, A5, C6, D6, E6, G5, A5, G5, E5, D5, C6, E6, G6, E6]
chords = [C3, A3, F3, G3]
bar = BEAT * 4
t = 0.0
step = 0
while BACKGROUND_MUSIC and t < 19.2:
    full = 2.9 <= t < 17.2
    # marimba eighth notes, gentle at the start
    add(marimba(note_hz(melody[step % len(melody)]), 0.5, 0.17 if full else 0.11), t, pan=0.3 if step % 2 else -0.3)
    if step % 2 == 0:
        b = step // 8 % 4
        if full or t >= 17.2:
            add(bass(note_hz(chords[b]) , 0.45, 0.3), t)
    if full:
        if step % 4 == 0:
            add(kick(0.35), t)
        if step % 8 == 4:
            add(clap(0.1), t)
        add(shaker(0.045 if step % 2 else 0.025), t + BEAT / 4, pan=0.5)
    t += BEAT / 2
    step += 1

# ---- sounds on the picture ----
add(click(0.18), 2.4)                                  # clock ticks over
add(pop(0.35), 3.05)                                   # pet jumps in
add(marimba(note_hz(G5), 0.7, 0.4), 3.45)              # bubble: hello, two notes
add(marimba(note_hz(C6), 0.9, 0.42), 3.59)
add(click(0.3), 5.35)                                  # press Prayed
for i, n in enumerate([C6, E6, G6]):                   # yay
    add(marimba(note_hz(n), 0.6, 0.38), 5.55 + i * 0.09)
add(whoosh(0.5, 0.08), 6.75)
add(pop(0.3, 700, 1300), 7.2)                          # banner slides in
add(marimba(note_hz(E6), 0.6, 0.35), 7.25)
add(click(0.25), 7.85)                                 # Done
add(pop(0.35), 8.35)                                   # cloud pops up
add(marimba(note_hz(G5), 0.7, 0.35), 8.5)
add(marimba(note_hz(C6), 0.9, 0.38), 8.64)
for k in range(20):                                    # countdown ticks
    add(click(0.06), 9.0 + k * 1.3 / 20)
for i, n in enumerate([C6, E6, G6]):                   # break done
    add(marimba(note_hz(n), 0.6, 0.36), 10.3 + i * 0.09)
add(whoosh(0.5, 0.1), 10.75)
for i, n in enumerate([C6, D6, E6, G6, C6 + 12]):      # five pets pop in
    add(pop(0.28, 450 + i * 60, 1000 + i * 120), 11.3 + i * 0.13)
    add(marimba(note_hz(n), 0.4, 0.22), 11.32 + i * 0.13)
add(whoosh(0.6, 0.16), 15.85)                          # light -> dark
add(whoosh(0.5, 0.1), 17.05)
add(pop(0.35), 17.4)                                   # end card
for i, n in enumerate([C5, E5, G5, C6, E6, G6]):       # final flourish
    add(marimba(note_hz(n), 1.2, 0.3), 17.65 + i * 0.07, pan=-0.4 + i * 0.16)
add(marimba(note_hz(C6), 2.0, 0.35), 18.2)
add(marimba(note_hz(G5), 2.0, 0.25), 18.2)

# ---- finish: soft limiter, fade in/out ----
fade = np.ones(N)
fade[: int(0.15 * SR)] = np.linspace(0, 1, int(0.15 * SR))
fade[-int(1.0 * SR):] = np.linspace(1, 0, int(1.0 * SR)) ** 1.5
mix *= fade[:, None]
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
mix *= 0.89 / max(1e-6, np.abs(mix).max())

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "music.wav")
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("wrote", out)
