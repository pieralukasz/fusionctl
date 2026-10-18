"""FusionBridge: local HTTP bridge so the `fusionctl` CLI can drive the running Fusion session.

Fusion's API only works inside the Fusion process and on its main thread.
The HTTP server runs on a worker thread, queues each request and fires a
CustomEvent; the handler executes the request on the main thread.
Binds to 127.0.0.1 only and requires the token from ~/.config/fusionctl/token.
Operations live in bridge_ops.py and are reloaded by the "reload" op.
"""
import adsk.core
import importlib
import json
import os
import queue
import secrets
import sys
import threading
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import bridge_ops  # noqa: E402

EVENT_ID = "FusionBridgeExec"
HOST = "127.0.0.1"
PORT = int(os.environ.get("FUSIONCTL_PORT", "18765"))
CONF_DIR = os.path.expanduser(os.environ.get("FUSIONCTL_CONFIG_DIR", "~/.config/fusionctl"))
TOKEN_FILE = os.path.join(CONF_DIR, "token")
TIMEOUT_S = 600

_app = None
_httpd = None
_custom_event = None
_handlers = []  # keep handler refs alive, otherwise they are garbage-collected
_requests = queue.Queue()
_results = {}
_session = {}  # persistent state across calls (exec globals)
_token = None


def _load_token():
    os.makedirs(CONF_DIR, mode=0o700, exist_ok=True)
    if not os.path.exists(TOKEN_FILE):
        fd = os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(secrets.token_hex(24))
    with open(TOKEN_FILE) as f:
        return f.read().strip()


def _dispatch(req):
    global bridge_ops
    if req["op"] == "reload":
        bridge_ops = importlib.reload(bridge_ops)
        return {"reloaded": True, "ops": sorted(bridge_ops.OPS)}
    fn = bridge_ops.OPS.get(req["op"])
    if fn is None:
        raise ValueError("unknown op: %s" % req["op"])
    return fn(_app, _session, req)


class _ExecHandler(adsk.core.CustomEventHandler):
    def notify(self, args):
        # Fusion can coalesce several fired events into one: drain the whole queue.
        while not _requests.empty():
            rid, req, done = _requests.get()
            try:
                _results[rid] = {"ok": True, "data": _dispatch(req)}
            except Exception:
                _results[rid] = {"ok": False, "error": traceback.format_exc()}
            finally:
                done.set()


class _Http(BaseHTTPRequestHandler):
    def _reply(self, code, payload):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        # Browsers always send Origin on cross-site POSTs; the CLI never does.
        if self.headers.get("Origin") or self.headers.get("X-Fusion-Token") != _token:
            return self._reply(403, {"ok": False, "error": "forbidden"})
        try:
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            assert isinstance(req.get("op"), str)
        except Exception:
            return self._reply(400, {"ok": False, "error": "bad request"})
        done = threading.Event()
        rid = id(done)
        _requests.put((rid, req, done))
        adsk.core.Application.get().fireCustomEvent(EVENT_ID, "")  # the only API call safe off the main thread
        if not done.wait(timeout=TIMEOUT_S):
            return self._reply(504, {"ok": False, "error": "timeout (modal dialog open in Fusion?)"})
        self._reply(200, _results.pop(rid))

    def log_message(self, *a):
        pass


def run(context):
    global _app, _httpd, _custom_event, _token
    try:
        _app = adsk.core.Application.get()
        _token = _load_token()
        try:
            _app.unregisterCustomEvent(EVENT_ID)
        except Exception:
            pass
        _custom_event = _app.registerCustomEvent(EVENT_ID)
        h = _ExecHandler()
        _custom_event.add(h)
        _handlers.append(h)
        _httpd = ThreadingHTTPServer((HOST, PORT), _Http)
        threading.Thread(target=_httpd.serve_forever, daemon=True).start()
    except Exception:
        if _app:
            _app.userInterface.messageBox("FusionBridge failed:\n" + traceback.format_exc())


def stop(context):
    global _httpd
    if _httpd:
        _httpd.shutdown()
        _httpd.server_close()
        _httpd = None
    try:
        _app.unregisterCustomEvent(EVENT_ID)
    except Exception:
        pass
    _handlers.clear()
