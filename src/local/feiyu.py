"""Optional adapter for a user-installed FeiyuVoice service. No audio, key or model is downloaded at install."""

import argparse
import getpass
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = "http://127.0.0.1:9880/v1"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def synth(text, style, key):
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

    def request(path, data=None, wav=False):
        headers = {"Content-Type": "application/json"}
        if key:
            headers["Authorization"] = "Bearer " + key
        req = urllib.request.Request(
            BASE + path, None if data is None else json.dumps(data).encode(), headers
        )
        with client.open(req, timeout=45) as r:
            result = r.read(32 * 1024 * 1024 + 1)
            if len(result) > 32 * 1024 * 1024:
                raise ValueError("文件过大")
            return result if wav else json.loads(result)

    job = request("/speech", {"voice": "feiyu", "style": style, "text": text})["id"]
    if not re.fullmatch("[a-f0-9]{32}", job):
        raise ValueError("任务编号无效")
    path = "/jobs/" + job
    for _ in range(300):
        status = request(path)["status"]
        if status == "success":
            audio = request(path + "/audio", wav=True)
            if audio[:4] != b"RIFF" or audio[8:12] != b"WAVE" or len(audio) < 100:
                raise ValueError("音频格式无效")
            return audio
        if status in ("failed", "interrupted"):
            raise RuntimeError("合成中断或失败")
        time.sleep(1.2)
    raise TimeoutError("等待合成超时")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--sample", action="store_true", help="Only synthesize the opening greeting.")
    mode = a.add_mutually_exclusive_group()
    # --dry-run may be combined with --sample, but not with --restore.
    mode.add_argument(
        "--restore", action="store_true", help="Deactivate overrides without deleting audio."
    )
    mode.add_argument("--dry-run", action="store_true", help="List planned lines only.")
    args = a.parse_args()
    folder = ROOT / "feiyu"

    def update(active):
        tmp = folder / "active.js.tmp"
        tmp.write_text("window.feiyuClips=" + json.dumps(active) + "\n", encoding="utf-8")
        tmp.replace(folder / "active.js")

    if args.restore:
        update([])
        print("已经切回原声，请重新载入游戏。")
        return
    lines = json.loads((folder / "lines.json").read_text(encoding="utf-8"))
    if any(not re.fullmatch(r"\d{4}", line["clip"]) or line["id"] != 0 for line in lines):
        a.error("飞鱼配音索引含无效编号")
    selected = [line for line in lines if not args.sample or line["kind"] == "greeting"]
    existing = {line["clip"] for line in lines if (folder / (line["clip"] + ".wav")).is_file()}
    needs_synthesis = not args.dry_run and any(line["clip"] not in existing for line in selected)
    key = getpass.getpass("FeiyuVoice API key: ") if needs_synthesis else ""
    for line in selected:
        clip, style, text = line["clip"], line["style"], line["text"]
        print(clip, style, text)
        if args.dry_run or clip in existing:
            continue
        target = folder / (clip + ".wav")
        data = synth(text, style, key)
        with target.open("xb") as audio:
            audio.write(data)
    if not args.dry_run:
        active = [line["clip"] for line in selected if (folder / (line["clip"] + ".wav")).is_file()]
        update(active)
        print("请重新载入游戏。输入 python Feiyu.py --restore 可随时切回原声。")


if __name__ == "__main__":
    main()
