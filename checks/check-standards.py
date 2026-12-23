"""Check this project with the pinned Standards v0.4.1 source release."""

import argparse
import hashlib
import json
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SOURCE_URL = (
    "https://github.com/ranzevor/Standards/releases/download/v0.4.1/Standards-v0.4.1-source.zip"
)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check(standards):
    sys.path.insert(0, str(standards))
    from checks.project_adoption import validate_record
    from checks.project_readme import validate_document_links
    from checks.readme_badges import validate_badge
    from checks.repository_naming import validate_selected_name
    from checks.software_repository import validate_profile

    meta = json.loads((ROOT / "project.json").read_text(encoding="utf-8"))
    require(validate_selected_name(meta["name"]), "Invalid repository name")

    def read(path):
        return json.loads(path.read_text(encoding="utf-8"))

    profile = validate_profile(
        read(ROOT / "checks/repository-preflight.json"),
        read(standards / "registry/schemas/software-repository-profile.schema.json"),
        ROOT,
    )
    adoption = validate_record(
        read(ROOT / "governance/adoption.json"),
        read(standards / "registry/standards.json"),
        read(standards / "registry/requirements.json"),
        standards,
    )
    contract = read(ROOT / "governance/readme-contract.json")
    require(contract["badge_protocol"] == "shields-static/1", "Invalid badge protocol")
    cover = contract["cover"]
    require(digest(ROOT / cover["path"]) == cover["sha256"], "Cover bytes differ")
    summaries = {}
    for language in contract["languages"].values():
        name = language["path"]
        require(digest(ROOT / name) == language["sha256"], "README source identity differs")
        records, summary = validate_document_links(ROOT, name)
        for badge in contract["badges"]:
            validate_badge(ROOT, records, badge)
        require(
            any(row["kind"] == "image" and row["url"] == cover["path"] for row in records),
            "Cover missing from README",
        )
        summaries[name] = summary
    for path in [
        *ROOT.glob("*.md"),
        *(ROOT / "docs").glob("*.md"),
        *(ROOT / "governance").glob("*.md"),
        *(ROOT / "engine").glob("*.md"),
        *(ROOT / "audio-kit").glob("*.md"),
    ]:
        name = path.relative_to(ROOT).as_posix()
        if name not in summaries:
            _, summaries[name] = validate_document_links(ROOT, name)
    analysis = json.loads(
        subprocess.check_output(
            [
                sys.executable,
                "-X",
                "utf8",
                "-B",
                str(standards / "tools/analyze_adoption.py"),
                "--project",
                str(ROOT),
                "--record",
                str(ROOT / "governance/adoption.json"),
            ],
            text=True,
            encoding="utf-8",
        )
    )
    require(not analysis["gaps"], "Adoption dependency gap")
    reviews = read(ROOT / "governance/dependency-review.json")
    expected = {(r["from"], r["to"], r["interface"]) for r in analysis["review"]}
    recorded = {(r["from"], r["to"], r["interface"]) for r in reviews}
    require(expected == recorded, "Conditional dependency review differs from analyzer")
    require(
        all(r["applicability"] == "not-triggered" and r["reason"] for r in reviews),
        "Unresolved conditional dependency",
    )
    # The official commit checker and its vendored parser are identical to the
    # pinned release, not a reimplementation of its rules.
    for relative in [
        ".github/scripts/governance_gate.cjs",
        ".github/scripts/vendor/commonmark-0.29.2.min.cjs",
        "LICENSES/CommonMark-0.29.2.txt",
    ]:
        require(digest(ROOT / relative) == digest(standards / relative), relative + " drift")
    components = read(ROOT / "governance/components.json")
    ids = set()
    for component in components["distributed"]:
        require(component["id"] not in ids, "Duplicate component identity")
        ids.add(component["id"])
        require(
            digest(ROOT / component["distributed_path"]) == component["sha256"], "Component drift"
        )
        for notice in component["notices"]:
            require((ROOT / notice).is_file(), "Component notice missing")
    require((ROOT / components["embedded_provenance"]).is_file(), "Embedded provenance missing")
    require(
        read(ROOT / "package.json")["version"] == meta["version"].removeprefix("v"),
        "Package and project versions differ",
    )
    print(
        json.dumps(
            {"profile": profile, "adoption": adoption, "links": summaries}, ensure_ascii=False
        )
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--standards", type=Path)
    choice.add_argument("--download", action="store_true")
    args = parser.parse_args()
    if args.standards:
        check(args.standards.resolve())
        return
    with tempfile.TemporaryDirectory() as work:
        directory = Path(work)
        archive = directory / "standards.zip"
        with urllib.request.urlopen(SOURCE_URL, timeout=60) as response:
            archive.write_bytes(response.read())
        meta = json.loads((ROOT / "project.json").read_text(encoding="utf-8"))
        require(
            digest(archive) == meta["standards_source_sha256"], "Standards source digest differs"
        )
        with ZipFile(archive) as package:
            package.extractall(directory)
        check(directory / "Standards-v0.4.1/source")


if __name__ == "__main__":
    main()
