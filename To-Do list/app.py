"""
FIELD LOG — an advanced TO-DO application
Flask backend + a "false database" (JSON file + in-memory cache).

Run:
    pip install -r requirements.txt
    python app.py
Then open http://127.0.0.1:5000
"""

from flask import Flask, jsonify, request, render_template
from datetime import datetime, date
import json
import os
import threading

DATA_FILE = os.path.join(os.path.dirname(__file__), "fake_tasks_db.json")
DATE_FORMAT = "%Y-%m-%d"
DATE_FORMAT_HUMAN = "YYYY-MM-DD"

app = Flask(__name__)


# ----------------------------------------------------------------------
# Fake DB: a JSON file on disk backed by an in-memory cache, guarded by
# a lock so concurrent requests from the browser don't clobber writes.
# ----------------------------------------------------------------------
class FakeDB:
    def __init__(self, path=DATA_FILE):
        self.path = path
        self._cache = []
        self._lock = threading.Lock()
        self._load()

    def _load(self):
        if os.path.exists(self.path):
            try:
                with open(self.path, "r", encoding="utf-8") as f:
                    self._cache = json.load(f)
            except Exception:
                self._cache = []
        else:
            self._cache = []

    def _save(self):
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(self._cache, f, ensure_ascii=False, indent=2)

    def all(self):
        with self._lock:
            return list(self._cache)

    def next_id(self):
        return max((t["id"] for t in self._cache), default=0) + 1

    def insert(self, task):
        with self._lock:
            task["id"] = self.next_id()
            self._cache.append(task)
            self._save()
            return dict(task)

    def update(self, tid, new_task):
        with self._lock:
            for i, t in enumerate(self._cache):
                if t["id"] == tid:
                    new_task["id"] = tid
                    self._cache[i] = new_task
                    self._save()
                    return dict(new_task)
            return None

    def delete(self, tid):
        with self._lock:
            for i, t in enumerate(self._cache):
                if t["id"] == tid:
                    del self._cache[i]
                    self._save()
                    return True
            return False

    def find(self, tid):
        with self._lock:
            for t in self._cache:
                if t["id"] == tid:
                    return dict(t)
            return None


db = FakeDB()


# ----------------------------------------------------------------------
# Utilities
# ----------------------------------------------------------------------
def parse_date(s):
    if not s:
        return None
    s = s.strip()
    if not s:
        return None
    try:
        return datetime.strptime(s, DATE_FORMAT).strftime(DATE_FORMAT)
    except ValueError:
        return None


def today_str():
    return date.today().strftime(DATE_FORMAT)


def sort_tasks(tasks, sort_key):
    order = {"high": 0, "medium": 1, "low": 2}
    if sort_key == "priority_due":
        tasks.sort(key=lambda t: (order.get(t.get("priority", "medium"), 1), t.get("due") or "9999-12-31"))
    elif sort_key == "due_priority":
        tasks.sort(key=lambda t: (t.get("due") or "9999-12-31", order.get(t.get("priority", "medium"), 1)))
    elif sort_key == "created":
        tasks.sort(key=lambda t: t.get("created") or "")
    elif sort_key == "status":
        tasks.sort(key=lambda t: t.get("status", ""))
    return tasks


def filter_tasks(tasks, filt):
    if filt == "all" or not filt:
        return tasks
    if filt in ("todo", "in-progress", "done"):
        return [t for t in tasks if t.get("status") == filt]
    if filt == "due-today":
        return [t for t in tasks if t.get("due") == today_str()]
    if filt == "high-priority":
        return [t for t in tasks if t.get("priority") == "high"]
    return tasks


# ----------------------------------------------------------------------
# Page route
# ----------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html", today=today_str())


# ----------------------------------------------------------------------
# API routes
# ----------------------------------------------------------------------
@app.route("/api/tasks", methods=["GET"])
def api_list_tasks():
    tasks = db.all()

    q = request.args.get("q", "").strip().lower()
    if q:
        tasks = [
            t for t in tasks
            if q in t.get("title", "").lower() or q in t.get("description", "").lower()
        ]

    filt = request.args.get("filter", "all")
    tasks = filter_tasks(tasks, filt)

    sort_key = request.args.get("sort", "priority_due")
    tasks = sort_tasks(tasks, sort_key)

    return jsonify({"tasks": tasks, "total": len(db.all()), "today": today_str()})


@app.route("/api/tasks/<int:tid>", methods=["GET"])
def api_get_task(tid):
    task = db.find(tid)
    if not task:
        return jsonify({"error": "Task not found"}), 404
    return jsonify(task)


@app.route("/api/tasks", methods=["POST"])
def api_create_task():
    payload = request.get_json(force=True, silent=True) or {}
    title = (payload.get("title") or "").strip()
    if not title:
        return jsonify({"error": "Title is required."}), 400

    due_raw = (payload.get("due") or "").strip()
    due = None
    if due_raw:
        due = parse_date(due_raw)
        if not due:
            return jsonify({"error": f"Due date must be {DATE_FORMAT_HUMAN}."}), 400

    task = {
        "title": title,
        "description": (payload.get("description") or "").strip(),
        "priority": payload.get("priority") if payload.get("priority") in ("low", "medium", "high") else "medium",
        "status": payload.get("status") if payload.get("status") in ("todo", "in-progress", "done") else "todo",
        "due": due,
        "created": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    saved = db.insert(task)
    return jsonify(saved), 201


@app.route("/api/tasks/<int:tid>", methods=["PUT"])
def api_update_task(tid):
    existing = db.find(tid)
    if not existing:
        return jsonify({"error": "Task not found"}), 404

    payload = request.get_json(force=True, silent=True) or {}
    title = (payload.get("title") or "").strip()
    if not title:
        return jsonify({"error": "Title is required."}), 400

    due_raw = (payload.get("due") or "").strip()
    due = None
    if due_raw:
        due = parse_date(due_raw)
        if not due:
            return jsonify({"error": f"Due date must be {DATE_FORMAT_HUMAN}."}), 400

    new_task = {
        "title": title,
        "description": (payload.get("description") or "").strip(),
        "priority": payload.get("priority") if payload.get("priority") in ("low", "medium", "high") else "medium",
        "status": payload.get("status") if payload.get("status") in ("todo", "in-progress", "done") else "todo",
        "due": due,
        "created": existing.get("created"),
    }
    saved = db.update(tid, new_task)
    return jsonify(saved)


@app.route("/api/tasks/<int:tid>/done", methods=["POST"])
def api_mark_done(tid):
    task = db.find(tid)
    if not task:
        return jsonify({"error": "Task not found"}), 404
    task["status"] = "done"
    saved = db.update(tid, task)
    return jsonify(saved)


@app.route("/api/tasks/<int:tid>", methods=["DELETE"])
def api_delete_task(tid):
    ok = db.delete(tid)
    if not ok:
        return jsonify({"error": "Task not found"}), 404
    return jsonify({"deleted": tid})


if __name__ == "__main__":
    app.run(debug=True)
