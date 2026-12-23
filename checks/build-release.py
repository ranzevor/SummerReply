"""Build the static release from the reviewed, exact-path inventory."""

import argparse
import hashlib
import json
import os
import tempfile
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = "FILE-MANIFEST.json"
ALLOWLIST = "checks/release-files.txt"
VERSION = "v1.0.0"
ARCHIVE = f"SummerReply-{VERSION}.zip"


def release_paths(root):
    inventory = root / ALLOWLIST
    if inventory.is_symlink() or inventory.parent.is_symlink():
        raise ValueError(f"Symlink in release path: {ALLOWLIST}")
    paths = inventory.read_text(encoding="utf-8").splitlines()
    if not paths or paths != sorted(set(paths)) or ALLOWLIST not in paths:
        raise ValueError(f"{ALLOWLIST} must list unique, sorted paths and include itself.")
    for name in paths:
        rel = PurePosixPath(name)
        if (
            not name
            or name != name.strip()
            or rel.is_absolute()
            or rel.as_posix() != name
            or "\\" in name
            or ":" in name
            or ".." in rel.parts
            or name == MANIFEST
        ):
            raise ValueError(f"Invalid release path: {name!r}")
        path = root / rel
        if any((root / part).is_symlink() for part in (rel, *rel.parents)):
            raise ValueError(f"Symlink in release path: {name}")
        if not path.is_file():
            raise ValueError(f"Missing release file: {name}")
        yield name, path


def build(target, root=ROOT):
    root = root.resolve()
    if target.is_symlink():
        raise ValueError("Release output may not be a symlink.")
    target = target.resolve()
    if target.is_relative_to(root):
        raise ValueError("Write the release ZIP outside the game directory.")
    items = {name: path.read_bytes() for name, path in release_paths(root)}
    if items["feiyu/active.js"].strip() not in (
        b"window.feiyuClips=[]",
        b"window.feiyuClips = [];",
    ):
        raise ValueError("Run python Feiyu.py --restore before building.")
    records = [
        {"path": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        for name, data in items.items()
    ]
    manifest = {
        "manifest_excludes_itself": True,
        "release": VERSION,
        "files": records,
    }
    items[MANIFEST] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    manifest_path = root / MANIFEST
    if manifest_path.is_symlink():
        raise ValueError(f"Symlink at {MANIFEST}")
    previous_manifest = manifest_path.read_bytes() if manifest_path.exists() else None
    staged_zip = staged_manifest = None
    try:
        with tempfile.NamedTemporaryFile(
            dir=target.parent, prefix=".summer-release-", delete=False
        ) as stream:
            staged_zip = Path(stream.name)
        with ZipFile(staged_zip, "w", compression=ZIP_DEFLATED) as archive:
            for name, data in sorted(items.items()):
                info = ZipInfo("SummerReply/" + name, (1980, 1, 1, 0, 0, 0))
                info.compress_type = ZIP_DEFLATED
                info.external_attr = 0o100644 << 16
                archive.writestr(info, data)
        with ZipFile(staged_zip) as archive:
            if archive.testzip() is not None:
                raise ValueError("Generated ZIP failed CRC verification.")
        with tempfile.NamedTemporaryFile(
            dir=root, prefix=".summer-manifest-", delete=False
        ) as stream:
            staged_manifest = Path(stream.name)
            stream.write(items[MANIFEST])
        os.replace(staged_manifest, manifest_path)
        try:
            os.replace(staged_zip, target)
        except OSError:
            if previous_manifest is None:
                manifest_path.unlink()
            else:
                with tempfile.NamedTemporaryFile(
                    dir=root, prefix=".summer-restore-", delete=False
                ) as backup:
                    backup.write(previous_manifest)
                    previous = Path(backup.name)
                os.replace(previous, manifest_path)
            raise
    finally:
        for staged in (staged_zip, staged_manifest):
            if staged is not None:
                staged.unlink(missing_ok=True)
    with target.open("rb") as archive:
        digest = hashlib.file_digest(archive, "sha256").hexdigest()
    print(f"{len(items)} files, {target.stat().st_size} bytes")
    print(digest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", nargs="?", type=Path, default=ROOT.parent / ARCHIVE)
    build(parser.parse_args().target)
