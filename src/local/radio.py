"""Optional, loopback-only offline launcher. Double-click index.html for the static experience."""

import argparse
import getpass
import http.client
import io
import json
import math
import re
import sys
import threading
import wave
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
HOST = "127.0.0.1:9730"
ORIGIN = "http://" + HOST
CAST = [
    (3, 1.16),
    (4, 1.14),
    (8, 1.10),
    (14, 1.20),
    (10, 1.17),
    (40, 1.23),
    (30, 1.12),
    (7, 1.11),
    (9, 1.09),
    (13, 1.15),
    (5, 1.16),
    (55, 1.21),
    (6, 1.03),
    (31, 1.22),
    (12, 1.24),
    (15, 1.1),
    (16, 1.19),
    (17, 1.17),
]
voice_lock = threading.Lock()
engine = key = None


def load_voice(folder):
    import sherpa_onnx as onnx

    p = Path(folder).resolve()
    k = onnx.OfflineTtsKokoroModelConfig(
        model=str(p / "model.int8.onnx"),
        voices=str(p / "voices.bin"),
        tokens=str(p / "tokens.txt"),
        lexicon=str(p / "lexicon-zh.txt") + "," + str(p / "lexicon-us-en.txt"),
        data_dir=str(p / "espeak-ng-data"),
        dict_dir=str(p / "dict"),
        lang="zh",
    )
    return onnx.OfflineTts(
        onnx.OfflineTtsConfig(
            model=onnx.OfflineTtsModelConfig(kokoro=k, num_threads=3), silence_scale=0.45
        )
    )


def speak(actor, text):
    if (
        type(actor) is not int
        or not 0 <= actor < len(CAST)
        or not isinstance(text, str)
        or not 0 < len(text) <= 640
    ):
        raise ValueError("Invalid text")
    if actor == 0 and key is not None:
        from .feiyu import synth

        with voice_lock:
            return synth(
                text, "gentle" if re.search("喜欢|晚安|想你|陪你|没关系", text) else "cute", key
            )
    if not engine:
        return None
    import numpy as np

    sid, speed = CAST[actor]
    with voice_lock:
        p = engine.generate(text, sid=sid, speed=speed)
    x = np.array(p.samples, dtype=np.float32)
    if not len(x):
        return None
    x = (np.tanh(x * 0.117 / max(0.006, np.std(x))) * 28833).astype("<i2")
    memory = io.BytesIO()
    with wave.open(memory, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(p.sample_rate)
        f.writeframes(x.tobytes())
    return memory.getvalue()


def ollama_payload(data):
    model = data.get("model")
    messages = data.get("messages")
    if not isinstance(model, str) or not model.strip():
        raise ValueError("Invalid model")
    if not isinstance(messages, list) or not messages:
        raise ValueError("Invalid messages")
    for message in messages:
        if (
            not isinstance(message, dict)
            or message.get("role") not in {"system", "user", "assistant"}
            or not isinstance(message.get("content"), str)
        ):
            raise ValueError("Invalid message")
    if "max_tokens" in data and (type(data["max_tokens"]) is not int or data["max_tokens"] <= 0):
        raise ValueError("Invalid max_tokens")
    if "temperature" in data:
        value = data["temperature"]
        if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
            raise ValueError("Invalid temperature")
    result = {
        "model": model.strip(),
        "messages": [
            {"role": message["role"], "content": message["content"]} for message in messages
        ],
        "stream": False,
    }
    for field in ("max_tokens", "temperature"):
        if field in data:
            result[field] = data[field]
    return result


def ollama(data):
    # Only the fixed local chat endpoint is forwarded. No CORS, cookie or credential forwarding.
    safe = data
    client = http.client.HTTPConnection("127.0.0.1", 11434, timeout=62)
    try:
        client.request(
            "POST",
            "/v1/chat/completions",
            json.dumps(safe).encode(),
            {"Content-Type": "application/json"},
        )
        res = client.getresponse()
        body = res.read(2 * 1024 * 1024 + 1)
        if len(body) > 2 * 1024 * 1024:
            raise RuntimeError("Ollama response exceeds local bridge limit")
        if res.status == 200:
            try:
                json.loads(body)
            except ValueError as error:
                raise RuntimeError("Ollama response is not JSON") from error
        return res.status, body
    finally:
        client.close()


class Game(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass

    def send_head(self):
        path = urlsplit(self.path).path
        name = Path(self.translate_path(path)).resolve()
        allow = (
            "index.html",
            "src/game/game.js",
            "src/styles/screen.css",
            "src/styles/night.css",
            "src/game/night.js",
            "src/game/studio.js",
            "src/content/letters.js",
            "src/content/plot.js",
            "src/content/clips.js",
            "src/content/cues.js",
            "src/game/expressions.js",
            "src/game/story-state.js",
            "src/game/sound.js",
            "src/game/jukebox.js",
            "src/content/playlist.js",
            "src/game/preload.js",
            "src/game/save-store.js",
            "THIRD_PARTY_NOTICES.md",
        )
        if self.headers.get("Host") != HOST or not (name == ROOT or ROOT in name.parents):
            return self.send_error(403)
        rel = name.relative_to(ROOT)
        if (
            rel.parts
            and rel.as_posix() not in allow
            and (
                rel.parts[0]
                not in ["music", "engine", "art", "voices", "feiyu", "type", "audio-kit"]
                or name.suffix.lower()
                not in [".js", ".ttf", ".mp3", ".wav", ".webp", ".txt", ".md", ".zip"]
            )
        ):
            return self.send_error(404)
        return super().send_head()

    def list_directory(self, *args):
        return self.send_error(404)

    def do_POST(self):
        if (
            self.headers.get("Origin") != ORIGIN
            or self.headers.get("Host") != HOST
            or self.headers.get_content_type() != "application/json"
        ):
            return self.send_error(403)
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n < 150000:
                return self.send_error(413)
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict):
                return self.send_error(400)
            if self.path == "/radio/tts":
                result = speak(data["actor"], data["text"])
                if not result:
                    return self.send_error(404)
                status, mime = 200, "audio/wav"
            elif self.path == "/v1/chat/completions":
                status, result = ollama(ollama_payload(data))
                mime = "application/json"
            else:
                return self.send_error(404)
            self.send_response(status)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(result)))
            self.end_headers()
            self.wfile.write(result)
        except (ValueError, KeyError, TypeError):
            return self.send_error(400)
        except (BrokenPipeError, ConnectionResetError):
            return
        except Exception as e:
            print("Local service:", type(e).__name__, file=sys.stderr)
            self.send_error(502)


def main():
    global engine, key
    parser = argparse.ArgumentParser()
    parser.add_argument("--kokoro", help="Path to kokoro-int8-multi-lang-v1_1")
    parser.add_argument("--feiyu", action="store_true")
    args = parser.parse_args()
    if args.kokoro:
        engine = load_voice(args.kokoro)
    if args.feiyu:
        key = getpass.getpass("FeiyuVoice API key: ")
    url = ORIGIN + "/?radio=1" + ("&voice=all" if engine else "&voice=fish" if args.feiyu else "")
    with ThreadingHTTPServer(("127.0.0.1", 9730), Game) as server:
        print("FM 97.3", url, "(Ctrl+C to stop)")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
