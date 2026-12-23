"""Validate the optional local speech adapter dependency API."""

import unittest
from importlib.metadata import version

import numpy
from sherpa_onnx import OfflineTtsConfig, OfflineTtsKokoroModelConfig, OfflineTtsModelConfig


class KokoroConfiguration(unittest.TestCase):
    def test_locked_dependency_and_constructor(self):
        self.assertEqual(version("sherpa-onnx"), "1.12.40")
        self.assertEqual(version("sherpa-onnx-core"), "1.12.40")
        self.assertEqual(numpy.__version__, "2.2.6")
        model = OfflineTtsKokoroModelConfig(
            model="fixture.onnx",
            voices="fixture.bin",
            tokens="fixture.txt",
            lexicon="lexicon-zh.txt,lexicon-us-en.txt",
            data_dir="espeak",
            dict_dir="dict",
            lang="zh",
        )
        config = OfflineTtsConfig(
            model=OfflineTtsModelConfig(kokoro=model, num_threads=3), silence_scale=0.45
        )
        self.assertIsInstance(config, OfflineTtsConfig)


if __name__ == "__main__":
    unittest.main()
