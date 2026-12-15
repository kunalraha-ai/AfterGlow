"""Run with Python, NumPy, and FFmpeg after replacing site/assets/afterglow.mp3."""
import base64
import json
from pathlib import Path
import subprocess

import numpy as np

root = Path(__file__).resolve().parent.parent / "site"
audio = root / "assets" / "afterglow.mp3"

def decode(rate, channels):
    pcm = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(audio), "-map", "0:a:0", "-ar", str(rate),
        "-ac", str(channels), "-f", "f32le", "-"
    ])
    return np.frombuffer(pcm, dtype="<f4").reshape(-1, channels)

def peak_envelope():
    signal = decode(44100, 2)
    frames = np.array_split(signal, min(960,len(signal)))
    amp = np.array([.55*np.max(abs(b)) + .45*np.sqrt(np.mean(b*b))*2.7 for b in frames])
    amp = np.round(amp / max(1e-8,np.max(amp)),4)
    return [round(float(v),4) for v in amp]

def encode_band(bins, lo, hi):
    envelope = np.sqrt(np.square(bins[:,lo:hi]).mean(axis=-1))
    quiet, loud = np.percentile(envelope, [7,99])
    normalized = np.clip((envelope - quiet) / max(1e-8,loud - quiet),0,1)
    encoded = np.rint(np.power(normalized,.83) * 255).astype('u1')
    return base64.b64encode(encoded.tobytes()).decode()

def measure():
    peaks = peak_envelope()
    waveform = decode(24000,1).ravel()
    frames = waveform[:waveform.size//800*800].reshape((-1,800))
    bins = np.abs(np.fft.rfft(frames * np.hanning(800), axis=-1))
    data = dict(peaks=peaks,low=encode_band(bins,1,6),high=encode_band(bins,140,350))
    destination = root / "waveform.js"
    destination.write_text("// Envelope and 30 Hz bass and treble measurements.\nwindow.masterData = "
                           + json.dumps(data,separators=(',',':'))+";\n",encoding="utf-8")
    print(f"Analyzed {len(waveform)/24000:.2f} seconds of audio. Wrote {destination}")

if __name__ == '__main__':
    measure()
