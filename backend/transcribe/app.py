"""Speech to text with Whisper (faster-whisper), inside Lambda."""
import os
import sys
import tempfile
import types

from common import store

MODEL = os.environ.get("WHISPER_MODEL", "small")
_model = None


def to_transcript(segments):
    """Whisper segments -> the word list shape that common.recipe reads."""
    items = []
    for segment in segments:
        for word in segment.words or []:
            text = word.word.strip().strip("।,.?!")
            if text:
                items.append({"type": "pronunciation",
                              "start_time": "%.2f" % word.start,
                              "end_time": "%.2f" % word.end,
                              "alternatives": [{"content": text}]})
    return {"results": {"items": items}}


def load():
    global _model
    if _model is None:  # kept between calls while the function stays warm
        # The audio arrives already decoded, so the large "av" decoder is not shipped.
        sys.modules.setdefault("av", types.ModuleType("av"))
        from faster_whisper import WhisperModel
        _model = WhisperModel(MODEL, device="cpu", compute_type="int8",
                              cpu_threads=os.cpu_count() or 2,
                              download_root=os.path.join(tempfile.gettempdir(), "whisper"))
    return _model


def transcribe(pcm):
    """pcm: 16 kHz mono 16-bit audio, as bytes."""
    import numpy

    model = load()
    audio = numpy.frombuffer(pcm, numpy.int16).astype(numpy.float32) / 32768.0
    # A little silence helps Whisper keep the final words.
    audio = numpy.concatenate([audio, numpy.zeros(32000, numpy.float32)])
    # Measured on real footage: a spelling hint or carried-over text made it skip sentences.
    segments, _ = model.transcribe(audio, language="hi", word_timestamps=True,
                                   condition_on_previous_text=False)
    return to_transcript(segments)


def handler(event, _context):
    pcm = store.read_bytes("media/%s/audio_%d.pcm" % (event["id"], event["n"]))
    store.write_json("transcripts/%s/%d.json" % (event["id"], event["n"]), transcribe(pcm))
    return {"n": event["n"]}
