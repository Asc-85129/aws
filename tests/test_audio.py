import array
import importlib.util
import sys
import types
import unittest

sys.modules.setdefault("imageio_ffmpeg", types.ModuleType("imageio_ffmpeg"))
spec = importlib.util.spec_from_file_location("clip_step", "backend/clips/app.py")
clips = importlib.util.module_from_spec(spec)
spec.loader.exec_module(clips)


class CutTests(unittest.TestCase):
    def test_pieces_cover_everything_and_cut_in_silence(self):
        clips.CHUNK, rate = 30, clips.RATE
        data = bytearray(array.array("h", [3000]).tobytes() * (16000 * 70))
        data[33 * rate:34 * rate] = bytes(rate)  # one second of silence
        parts = clips.pieces(bytes(data))
        self.assertEqual((parts[0][0], parts[-1][1]), (0, len(data)))
        self.assertTrue(all(a[1] == b[0] for a, b in zip(parts, parts[1:])))
        self.assertTrue(33 * rate <= parts[0][1] <= 34 * rate)


if __name__ == "__main__":
    unittest.main()
