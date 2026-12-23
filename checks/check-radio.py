"""Exercise the loopback HTTP boundary with a local isolated server."""

import http.client
import json
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.local import radio as Radio  # noqa: E402


class RadioBoundary(unittest.TestCase):
    def test_loopback_request_and_path_boundaries(self):
        with ThreadingHTTPServer(("127.0.0.1", 0), Radio.Game) as server:
            host = f"127.0.0.1:{server.server_port}"
            with patch.object(Radio, "HOST", host), patch.object(Radio, "ORIGIN", "http://" + host):
                worker = threading.Thread(target=server.serve_forever, daemon=True)
                worker.start()
                try:

                    def request(method, path, payload=None, headers=None):
                        with_headers = {"Host": host, **(headers or {})}
                        connection = http.client.HTTPConnection("127.0.0.1", server.server_port)
                        try:
                            connection.request(method, path, payload, headers=with_headers)
                            response = connection.getresponse()
                            return response.status, response.read()
                        finally:
                            connection.close()

                    self.assertEqual(request("GET", "/")[0], 200)
                    self.assertEqual(request("GET", "/src/game/game.js")[0], 200)
                    self.assertEqual(request("GET", "/src/styles/screen.css")[0], 200)
                    self.assertEqual(request("GET", "/.git/config")[0], 404)
                    self.assertEqual(request("GET", "/README.md")[0], 404)
                    self.assertEqual(request("GET", "/", headers={"Host": "other.example"})[0], 403)
                    payload = json.dumps({"actor": 1, "text": "测试"})
                    headers = {"Content-Type": "application/json", "Origin": "http://" + host}
                    self.assertEqual(request("POST", "/radio/tts", payload, headers)[0], 404)
                    self.assertEqual(
                        request(
                            "POST",
                            "/radio/tts",
                            payload,
                            {**headers, "Origin": "https://other.example"},
                        )[0],
                        403,
                    )
                    self.assertEqual(request("POST", "/radio/tts", "[]", headers)[0], 400)
                    self.assertEqual(
                        request(
                            "POST",
                            "/radio/tts",
                            json.dumps({"actor": True, "text": "测试"}),
                            headers,
                        )[0],
                        400,
                    )
                    with patch.object(Radio, "ollama", return_value=(200, b"{}")) as upstream:
                        self.assertEqual(
                            request("POST", "/v1/chat/completions", "{}", headers)[0], 400
                        )
                        upstream.assert_not_called()
                        data = {
                            "model": "local-test",
                            "messages": [{"role": "user", "content": "测试"}],
                            "max_tokens": 450,
                            "temperature": 0.75,
                            "stream": True,
                            "irrelevant": "ignored",
                        }
                        self.assertEqual(
                            request("POST", "/v1/chat/completions", json.dumps(data), headers)[0],
                            200,
                        )
                        upstream.assert_called_once_with(
                            {
                                "model": "local-test",
                                "messages": [{"role": "user", "content": "测试"}],
                                "max_tokens": 450,
                                "temperature": 0.75,
                                "stream": False,
                            }
                        )
                finally:
                    server.shutdown()
                    worker.join(timeout=5)


if __name__ == "__main__":
    unittest.main()
