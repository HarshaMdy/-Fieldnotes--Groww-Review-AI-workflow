"""Run the Fieldnotes Python analysis worker separately from Vercel."""

import hmac
import json
import os
import re
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from threading import BoundedSemaphore
from wsgiref.simple_server import make_server

if sys.flags.isolated:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from analyze_uploaded_reviews import build_batches, build_report, groq_key, read_reviews, write_product_pulse

ROOT = Path(os.environ.get("FIELDNOTES_WORKER_DATA", ".runtime/worker-jobs")).resolve()
MIME = [("Content-Type", "application/json; charset=utf-8"), ("Cache-Control", "no-store")]
JOB_ROUTE = re.compile(r"/jobs/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(/email)?$")
PREPARED_EMAIL = re.compile(r"/prepared-email/([0-9a-f]{64})$")
QUEUE = ThreadPoolExecutor(max_workers=1)
SLOTS = BoundedSemaphore(3)


def write_json(path, obj):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def run(folder, product, selection):
    status = folder / "status.json"
    source = folder / "reviews.csv"
    try:
        write_json(status, {"state": "running", "progress": "Analyzing written reviews with Groq…"})
        reviews = read_reviews(source)
        batches = list(build_batches(reviews))
        key = groq_key()
        checkpoint = ROOT / "checkpoints"
        report = build_report(key, product, reviews, batches, checkpoint)
        write_product_pulse(report, reviews, key, checkpoint)
        report["selection"] = selection
        write_json(status, {"state": "complete", "report": report})
    except (OSError, ValueError, KeyError, TypeError) as error:
        message = str(error)
        safe = ("Groq", "Could not reach Groq", "Add a review", "The CSV", "Review row")
        write_json(status, {"state": "failed", "message": message if message.startswith(safe) else "The report could not be generated."})
    finally:
        source.unlink(missing_ok=True)
        SLOTS.release()


def app(env, start_response):
    def reply(code, payload):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        start_response(code, [*MIME, ("Content-Length", str(len(data)))])
        return [data]

    token = os.environ.get("FIELDNOTES_WORKER_TOKEN", "")
    if len(token) < 24 or not hmac.compare_digest(env.get("HTTP_AUTHORIZATION", "").encode(), f"Bearer {token}".encode()):
        return reply("401 Unauthorized", {"message": "Worker authorization required."})
    route, method = env["PATH_INFO"], env["REQUEST_METHOD"]
    prepared = PREPARED_EMAIL.fullmatch(route)
    if prepared and method in {"POST", "DELETE"}:
        folder = ROOT / "prepared-emails" / date.today().isoformat()
        folder.mkdir(parents=True, exist_ok=True)
        receipt = folder / prepared[1]
        if method == "DELETE":
            receipt.unlink(missing_ok=True)
            return reply("200 OK", {"reserved": False})
        if receipt.exists():
            return reply("409 Conflict", {"message": "A copy was already requested for this inbox today."})
        if len(list(folder.iterdir())) >= 20:
            return reply("429 Too Many Requests", {"message": "The daily Groww example email allowance has been reached."})
        receipt.touch(exist_ok=False)
        return reply("200 OK", {"reserved": True})
    if route == "/jobs" and method == "POST":
        product = env.get("HTTP_X_FIELDNOTES_PRODUCT", "")
        from urllib.parse import unquote
        product = unquote(product).strip()
        try:
            selection = json.loads(env.get("HTTP_X_FIELDNOTES_SELECTION", "{}"))
            if not isinstance(selection, dict):
                raise ValueError
        except ValueError:
            return reply("400 Bad Request", {"message": "The review selection was invalid."})
        size_value = env.get("CONTENT_LENGTH", "")
        size = int(size_value) if size_value.isdigit() else 0
        if not 1 <= len(product) <= 100 or not 0 < size <= 4 * 1024 * 1024:
            return reply("400 Bad Request", {"message": "Provide a product name and a CSV up to 4 MB."})
        if not SLOTS.acquire(blocking=False):
            return reply("429 Too Many Requests", {"message": "Analysis is busy. Try again after the current jobs finish."})
        try:
            job = str(uuid.uuid4())
            folder = ROOT / job
            folder.mkdir(parents=True)
            (folder / "reviews.csv").write_bytes(env["wsgi.input"].read(size))
            write_json(folder / "status.json", {"state": "running", "progress": "Queued for analysis…"})
            QUEUE.submit(run, folder, product, selection)
        except Exception:
            SLOTS.release()
            return reply("500 Internal Server Error", {"message": "Could not start analysis."})
        return reply("202 Accepted", {"id": job})

    match = JOB_ROUTE.fullmatch(route)
    if match:
        folder = ROOT / match[1]
        status = folder / "status.json"
        if status.is_file():
            state = json.loads(status.read_text(encoding="utf-8"))
            if not match[2] and method == "GET":
                return reply("200 OK", state)
            if match[2] and state["state"] == "complete":
                receipt = folder / "email-request"
                if method == "POST":
                    try:
                        receipt.touch(exist_ok=False)
                    except FileExistsError:
                        return reply("409 Conflict", {"message": "Email already requested."})
                    return reply("200 OK", {"reserved": True})
                if method == "DELETE":
                    receipt.unlink(missing_ok=True)
                    return reply("200 OK", {"reserved": False})
    return reply("404 Not Found", {"message": "Analysis was not found."})


if __name__ == "__main__":
    host = os.environ.get("FIELDNOTES_WORKER_BIND", "127.0.0.1")
    port = int(os.environ.get("PORT", "3131"))
    with make_server(host, port, app) as server:
        print(f"Fieldnotes worker listening on port {port}.", flush=True)
        server.serve_forever()
