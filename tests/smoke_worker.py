"""Run a live Groq upload through a disposable local worker. Sends no email."""

import json
import os
import secrets
import socket
import subprocess
import sys
import tempfile
from pathlib import Path
from time import monotonic, sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent.parent
REVIEWS = [
    "Calendar invites disappear when I switch time zones.",
    "The search screen freezes when I open older notes.",
    "Team sharing is easy but changing permissions takes too many clicks.",
    "Why did I get a second workspace seat fee after removing the member?",
    "I removed a teammate and still cannot tell why the invoice includes a seat charge.",
    "The latest update makes shared project search much slower.",
]


def main():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = str(listener.getsockname()[1])
    key = secrets.token_hex(32)
    with tempfile.TemporaryDirectory() as folder:
        env = {**os.environ, "FIELDNOTES_WORKER_TOKEN": key, "FIELDNOTES_WORKER_DATA": folder, "PORT": port}
        mock = "--mock" in sys.argv
        command = [sys.executable, "-B", "serve_analysis_worker.py"]
        if mock:
            command = [sys.executable, "-B", "-c", MOCK_WORKER]
        worker = subprocess.Popen(command, cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        def call(endpoint, method="GET", data=None, auth=True):
            headers = {"X-Fieldnotes-Product": "Papertrail%20Studio"}
            if auth:
                headers["Authorization"] = f"Bearer {key}"
            request = Request(f"http://127.0.0.1:{port}{endpoint}", data=data, method=method, headers=headers)
            try:
                with urlopen(request, timeout=5) as response:
                    return response.status, json.load(response)
            except HTTPError as error:
                return error.code, json.load(error)
        try:
            for _ in range(20):
                try:
                    code, _ = call("/jobs", auth=False)
                    break
                except URLError:
                    sleep(0.25)
            else:
                raise RuntimeError("Worker did not start.")
            assert code == 401, code
            dates = ["2026-12-15", "2026-12-14", "2026-12-13", "2026-12-12", "2026-12-11", "2026-12-10"]
            ratings = [2, 1, 3, 2, 2, 2]
            csv_text = "review_text,review_date,rating\n" + "\n".join(f"{review},{day},{rating}" for review, day, rating in zip(REVIEWS, dates, ratings))
            code, body = call("/jobs", method="POST", data=csv_text.encode())
            assert code == 202, body
            endpoint = f"/jobs/{body['id']}"
            deadline = monotonic() + 85
            while monotonic() < deadline:
                _, body = call(endpoint)
                if body["state"] != "running":
                    break
                sleep(2)
            assert body["state"] == "complete", body
            report = body["report"]
            assert report["product"] == "Papertrail Studio" and report["analyzed_review_count"] == 6, report
            assert report["quotes"] and all(q["text"] in REVIEWS[int(q["review_id"][1:]) - 1] for q in report["quotes"])
            assert len(report["weekly_pulse"]["action_ideas"]) == 3
            assert len(report["weekly_pulse"]["text"].split()) <= 250
            assert report["identified_fee_issue"] and len(report["identified_fee_issue"]["review_ids"]) >= 2
            assert call(f"{endpoint}/email", method="POST", data=b"")[0] == 200
            assert call(f"{endpoint}/email", method="POST", data=b"")[0] == 409
            mode = "mock Groq responses" if mock else "live Groq"
            print(f"Worker OK ({mode}): {report['analyzed_review_count']} reviews, {len(report['quotes'])} verified quotes, 3 actions, recurring fee identified, duplicate email request rejected.")
        finally:
            worker.terminate()
            worker.wait(timeout=5)


MOCK_WORKER = """
import os, sys
from wsgiref.simple_server import make_server
sys.path.insert(0, os.getcwd())
import analyze_uploaded_reviews as analysis
import serve_analysis_worker as worker
worker.groq_key = lambda: 'unused-test-key'

def fixture(key, instructions, payload, schema, checkpoint):
    if instructions == analysis.BATCH_INSTRUCTIONS:
        return {
            'themes': [
                {'name': 'Search performance', 'summary': 'Search freezes or slows down.', 'review_ids': ['r2', 'r6']},
                {'name': 'Seat billing', 'summary': 'Former team members appear to leave a seat charge.', 'review_ids': ['r4', 'r5']},
            ],
            'quotes': [{'review_id': 'r2', 'excerpt': 'The search screen freezes'}, {'review_id': 'r4', 'excerpt': 'second workspace seat fee'}],
            'fee_signals': [
                {'fee': 'workspace seat fee', 'question': 'Why did a removed seat stay on the bill?', 'evidence_ids': ['r4']},
                {'fee': 'seat charge', 'question': 'Why is there still a charge after removing a member?', 'evidence_ids': ['r5']},
            ],
        }
    if instructions == analysis.MERGE_INSTRUCTIONS:
        return {
            'themes': [{'name': item['name'], 'summary': item['summary'], 'candidate_ids': [item['id']]} for item in payload['themes']],
            'fee_signals': [{'fee': 'Workspace seat charge', 'question': 'Why am I charged after removing a seat?', 'candidate_ids': ['f0', 'f1']}],
        }
    return {'observation': 'Search and seat billing are recurring concerns.', 'action_ideas': ['Measure search latency.', 'Clarify seat removal on the invoice.', 'Add a confirmation when permissions change.']}

analysis.ask_groq = fixture
with make_server('127.0.0.1', int(os.environ['PORT']), worker.app) as server:
    server.serve_forever()
"""


if __name__ == "__main__":
    main()
