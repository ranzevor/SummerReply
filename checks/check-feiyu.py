"""Check the bundled dialogue manifest and exercise optional replacement without a real service."""

import contextlib
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.local import feiyu as Feiyu  # noqa: E402


class VoiceReplacement(unittest.TestCase):
    def test_manifest_matches_fixed_audio(self):
        clips = json.loads(
            subprocess.check_output(
                [
                    "node",
                    "-e",
                    "const fs=require('node:fs');"
                    "const vm=require('node:vm');"
                    "console.log(JSON.stringify(vm.runInNewContext("
                    "fs.readFileSync(process.argv[1], 'utf8')+'\\nclips')));",
                    str(ROOT / "src/content/clips.js"),
                ],
                encoding="utf-8",
            )
        )
        items = json.loads((ROOT / "feiyu/lines.json").read_text(encoding="utf-8"))
        self.assertEqual(len({line["clip"] for line in items}), len(items))
        self.assertEqual([line["clip"] for line in items if line["kind"] == "greeting"], ["0529"])
        for line in items:
            self.assertEqual(clips[f"0|{line['text']}"], line["clip"])
            self.assertTrue((ROOT / "voices" / f"{line['clip']}.mp3").is_file())

    def test_preview_generate_and_restore(self):
        audio = io.BytesIO()
        with wave.open(audio, "wb") as wav:
            wav.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
            wav.writeframes(b"\0" * 3200)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            shutil.copytree(ROOT / "feiyu", root / "feiyu", ignore=shutil.ignore_patterns("*.wav"))
            wav_file = root / "feiyu/0529.wav"
            active_file = root / "feiyu/active.js"

            def run(args):
                with (
                    patch.object(sys, "argv", ["Feiyu.py", *args]),
                    contextlib.redirect_stdout(io.StringIO()) as out,
                ):
                    Feiyu.main()
                return out.getvalue()

            with (
                patch.object(Feiyu, "ROOT", root),
                patch.object(Feiyu, "synth", return_value=audio.getvalue()) as synth,
            ):
                with patch.object(Feiyu.getpass, "getpass", return_value="test-key") as password:
                    self.assertIn("0529", run(["--dry-run", "--sample"]))
                    password.assert_not_called()
                    self.assertFalse(wav_file.exists())
                    run(["--sample"])
                    synth.assert_called_once()
                    self.assertEqual(wav_file.read_bytes(), audio.getvalue())
                    self.assertIn("0529", active_file.read_text())
                    run(["--restore"])
                    self.assertEqual(active_file.read_text().strip(), "window.feiyuClips=[]")
                    self.assertTrue(wav_file.is_file())
                    run(["--sample"])
                    self.assertEqual(password.call_count, 1)
                    synth.assert_called_once()


if __name__ == "__main__":
    unittest.main()
