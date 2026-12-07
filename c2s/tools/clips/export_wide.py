"""Renders the 1920x540 problem scene (index.html and problem_wide.js in this folder) to a silent mp4.

Usage: python3 export_wide.py OUT.mp4 light|dark [PAGE]   (PAGE: index.html, the problem scene, or final.html)
Like video/export.py, but for the pages in this folder (c2s/tools/clips): files that exist here are served from here (under /wide/),
everything else from the paper repository's video folder (C2S_VIDEO_DIR), which is only read. Headless Chrome opens /wide/?export, and
video/export.js posts every frame, which is piped into ffmpeg.
"""
import os
import subprocess
import sys
import tempfile
import threading
from http.server import ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

VIDEO = os.path.expanduser(os.environ.get("C2S_VIDEO_DIR", ""))   # the paper repository's video folder
if not os.path.isfile(os.path.join(VIDEO, "serve.py")):
    sys.exit("Set C2S_VIDEO_DIR to the paper repository's video folder (the one that holds serve.py).")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, VIDEO)
from serve import RangeHandler  # noqa: E402

PORT = int(os.environ.get("PORT", 8767))   # another port lets two renders run at once
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT, THEME = sys.argv[1], sys.argv[2]
PAGE = sys.argv[3] if len(sys.argv) > 3 else ""
assert THEME in ("light", "dark")
state = {"encoder": None, "failed": None}
finished = threading.Event()


class Handler(RangeHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        p = urlparse(path).path
        if p.startswith("/wide/"):
            local = os.path.join(HERE, p[len("/wide/"):] or "index.html")
            if os.path.isfile(local):
                return local
            p = p[len("/wide"):]
        return os.path.join(VIDEO, p.lstrip("/"))

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        url = urlparse(self.path)
        if url.path == "/frame":
            if state["encoder"] is None:
                state["encoder"] = subprocess.Popen(
                    ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", os.environ.get("FRAMES", "png"), "-i", "-",
                     "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                     "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", "-r", "30", OUT],
                    stdin=subprocess.PIPE)
            state["encoder"].stdin.write(body)
            n = int(parse_qs(url.query)["n"][0])
            if n % int(os.environ.get("EVERY", 150)) == 0:
                print("frame", n, flush=True)
        elif url.path == "/fail":
            state["failed"] = body.decode()
            finished.set()
        elif url.path == "/done":
            finished.set()
        self.send_response(204)
        self.end_headers()


server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
chrome = subprocess.Popen([CHROME, "--headless=new", "--window-size=1920,540",
                           "--user-data-dir=" + tempfile.mkdtemp(prefix="c2s_wide_"),
                           "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling",
                           "--disable-renderer-backgrounding", f"http://localhost:{PORT}/wide/{PAGE}?export" + ("&bg=light" if THEME == "light" else "")],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
finished.wait()
chrome.terminate()
if state["failed"]:
    sys.exit("export failed: " + state["failed"])
state["encoder"].stdin.close()
state["encoder"].wait()
print("wrote", OUT, flush=True)
