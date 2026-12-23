"""Verify the release inventory, save exclusion and reproducible ZIP bytes."""

import hashlib
import json
import shutil
import subprocess
import sys
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

if sys.flags.optimize:
    raise RuntimeError("Release verification requires assertions enabled")

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "SummerReply/"
PUBLIC_AUDIO_FILES = {
    "夏日回信_音乐生成提示词.md",
    "海风电台_四音动机.mid",
    "海风电台_四音动机.wav",
    "配音声线与角色对话接入.md",
    "夏日回信_18人声线试听.mp3",
    "试听时间表.txt",
}


def build(root, target):
    subprocess.run(
        [sys.executable, "-B", str(root / "checks/build-release.py"), str(target)], check=True
    )


def valid_zip(target, expected):
    with ZipFile(target) as archive:
        assert archive.namelist() == sorted(
            PREFIX + name for name in expected | {"FILE-MANIFEST.json"}
        )
        manifest = json.loads(archive.read(PREFIX + "FILE-MANIFEST.json"))
        assert manifest["release"] == json.loads(archive.read(PREFIX + "project.json"))["version"]
        assert set(manifest) == {"manifest_excludes_itself", "release", "files"}
        with ZipFile(BytesIO(archive.read(PREFIX + "audio-kit/Production.zip"))) as production:
            assert set(production.namelist()) == PUBLIC_AUDIO_FILES
            assert len(production.namelist()) == len(PUBLIC_AUDIO_FILES)
            assert production.testzip() is None
            assert production.comment == b""
            for entry in production.infolist():
                assert entry.date_time == (1980, 1, 1, 0, 0, 0)
                assert entry.comment == entry.extra == b""
            assert production.read("夏日回信_18人声线试听.mp3") == archive.read(
                PREFIX + "audio-kit/Cast.mp3"
            )
            assert production.read("夏日回信_音乐生成提示词.md") == archive.read(
                PREFIX + "audio-kit/MusicPrompts.md"
            )
            assert production.read("配音声线与角色对话接入.md") == archive.read(
                PREFIX + "audio-kit/VoiceManual.md"
            )
        assert [entry["path"] for entry in manifest["files"]] == sorted(expected)
        for entry in manifest["files"]:
            data = archive.read(PREFIX + entry["path"])
            assert len(data) == entry["bytes"]
            assert hashlib.sha256(data).hexdigest() == entry["sha256"]


def main():
    expected = set((ROOT / "checks/release-files.txt").read_text(encoding="utf-8").splitlines())
    with TemporaryDirectory() as work:
        work = Path(work)
        root = work / "game"
        for name in expected:
            target = root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, target)
        clean = work / "clean.zip"
        build(root, clean)
        valid_zip(clean, expected)
        for name in [
            "SummerReply-save.json",
            "voices/SummerReply-save.json",
            "notes-for-myself.txt",
            "audio-kit/production-review.csv",
        ]:
            (root / name).write_text("private fixture", encoding="utf-8")
        dirty = work / "dirty.zip"
        build(root, dirty)
        valid_zip(dirty, expected)
        assert clean.read_bytes() == dirty.read_bytes()
        original_archive = dirty.read_bytes()
        original_manifest = (root / "FILE-MANIFEST.json").read_bytes()
        (root / "index.html").unlink()
        failed = subprocess.run(
            [
                sys.executable,
                "-B",
                str(root / "checks/build-release.py"),
                str(work / "missing.zip"),
            ],
            capture_output=True,
            text=True,
        )
        assert failed.returncode != 0 and "Missing release file: index.html" in failed.stderr
        assert not (work / "missing.zip").exists()
        duplicate = subprocess.run(
            [sys.executable, "-B", str(root / "checks/build-release.py"), str(dirty)],
            capture_output=True,
            text=True,
        )
        assert duplicate.returncode != 0
        assert dirty.read_bytes() == original_archive
        assert (root / "FILE-MANIFEST.json").read_bytes() == original_manifest
        assert not list(work.glob(".summer-release-*"))
        assert not list(root.glob(".summer-manifest-*"))
    print(
        "Release checks passed: exact inventory, public audio materials, file digests, save exclusion, deterministic ZIP, missing file."
    )


if __name__ == "__main__":
    main()
