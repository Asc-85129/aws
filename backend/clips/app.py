"""Cuts a loop and frames for one cue or stage (ffmpeg comes from the imageio-ffmpeg package)."""
import array
import os
import subprocess
import tempfile

import imageio_ffmpeg

from common import recipe, store


def run(*args):
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error"] + list(args), check=True)


CHUNK = 180  # seconds of audio per Whisper worker
RATE = 16000 * 2  # bytes per second of 16 kHz mono 16-bit


def quiet_cut(data, target):
    """A byte position near `target` where nobody is talking."""
    half = RATE // 2
    spots = range(max(0, target - 10 * RATE), min(len(data) - half, target + 10 * RATE), RATE // 4)
    loudness = lambda i: sum(abs(s) for s in array.array("h", data[i:i + half])[::8])
    return (min(spots, key=loudness, default=target) + half // 2) // 2 * 2


def pieces(data):
    """[(start byte, end byte)] covering the whole soundtrack, at most 30 minutes."""
    at = [0]
    end = min(len(data), 1800 * RATE)
    while end - at[-1] > (CHUNK + 20) * RATE:
        at.append(quiet_cut(data, at[-1] + CHUNK * RATE))
    return list(zip(at, at[1:] + [end]))


def audio(event):
    """The soundtrack as raw 16 kHz mono, cut into pieces Whisper can do in parallel."""
    with tempfile.TemporaryDirectory() as folder:
        video, sound = os.path.join(folder, "in.mp4"), os.path.join(folder, "audio.pcm")
        store.download(event["videoKey"], video)
        run("-i", video, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", sound)
        with open(sound, "rb") as whole:
            data = whole.read()
        chunks = []
        for n, (begin, end) in enumerate(pieces(data)):
            piece = os.path.join(folder, "%d.pcm" % n)
            with open(piece, "wb") as out:
                out.write(data[begin:end])
            store.upload(piece, "media/%s/audio_%d.pcm" % (event["id"], n), "application/octet-stream")
            chunks.append({"n": n, "offset": begin / RATE})
    return {"chunks": chunks}


def handler(event, _context):
    if event["kind"] == "audio":
        return audio(event)
    recipe_id, kind, index = event["id"], event["kind"], event["index"]
    entry = store.read_json("media/%s/draft.json" % recipe_id)[kind][index]
    begin, length = recipe.clip_window(entry["start"], entry["end"])
    frames = []
    with tempfile.TemporaryDirectory() as folder:
        video = os.path.join(folder, "in.mp4")
        store.download(event["videoKey"], video)
        if kind in ("cues", "steps"):
            clip = os.path.join(folder, "clip.mp4")
            run("-ss", str(begin), "-i", video, "-t", str(length), "-an",
                "-vf", "scale=640:-2", "-pix_fmt", "yuv420p", "-movflags", "+faststart", clip)
            store.upload(clip, "media/%s/%s_%d.mp4" % (recipe_id, kind, index), "video/mp4")
        for n in range(3):
            frame = os.path.join(folder, "%d.jpg" % n)
            seek = ["-ss", str(begin + length * (n + 1) / 4)]
            still = ["-i", video, "-frames:v", "1", "-vf", "scale=640:-2", frame]
            try:
                run(*(seek + still))
            except subprocess.CalledProcessError:
                pass
            if not os.path.exists(frame):  # past the end: take the last moment
                run(*(["-sseof", "-0.5"] + still))
            key = "media/%s/%s_%d_%d.jpg" % (recipe_id, kind, index, n)
            store.upload(frame, key, "image/jpeg")
            frames.append(key)
    return dict(event, frames=frames)
