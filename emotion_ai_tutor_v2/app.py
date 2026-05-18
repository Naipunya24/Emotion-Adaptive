"""
app.py — Emotion-Aware AI System for Real-Time Classroom Monitoring
====================================================================
Flask backend with full REST API for:
  - Multimodal emotion detection (face + text fusion)
  - Smart alert system
  - AI-based teaching suggestions
  - Emotion trend tracking (SQLite)
  - Multi-student support

Run with:  python app.py
"""

from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
import base64
import numpy as np
import cv2
import sqlite3
import os
from datetime import datetime

# ── Our own modules ──────────────────────────────────────────────
from emotion_detector import detect_emotion_from_frame
from text_analyzer    import analyze_text_emotion
from fusion           import fuse_emotions
from suggestions      import get_suggestion, is_alert_emotion

app = Flask(__name__)
CORS(app)

# ════════════════════════════════════════════════════════════════
# DATABASE SETUP  (SQLite — single file, zero configuration)
# ════════════════════════════════════════════════════════════════
DB_PATH = "emotions.db"

def init_db():
    """Create tables if they don't exist."""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS emotion_log (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id  TEXT    NOT NULL,
            face_emotion  TEXT,
            text_emotion  TEXT,
            final_emotion TEXT  NOT NULL,
            source      TEXT,
            timestamp   TEXT    NOT NULL
        )
    """)
    conn.commit()
    conn.close()

def db_insert(student_id, face_emo, text_emo, final_emo, source):
    """Insert one emotion record into the database."""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO emotion_log (student_id, face_emotion, text_emotion, final_emotion, source, timestamp)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (student_id, face_emo, text_emo, final_emo, source, datetime.now().isoformat()))
    conn.commit()
    conn.close()

def db_fetch_all():
    """Return all rows as a list of dicts."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM emotion_log ORDER BY id DESC")
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return rows

def db_fetch_recent(limit=10):
    """Return the most recent N records."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM emotion_log ORDER BY id DESC LIMIT ?", (limit,))
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    return list(reversed(rows))   # oldest → newest for trend display

def db_clear():
    """Delete all records."""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("DELETE FROM emotion_log")
    conn.commit()
    conn.close()


# ════════════════════════════════════════════════════════════════
# PAGE ROUTES
# ════════════════════════════════════════════════════════════════

@app.route("/")
def index():
    """Student-facing page."""
    return render_template("index.html")


@app.route("/dashboard")
def dashboard():
    """Teacher dashboard."""
    return render_template("dashboard.html")


# ════════════════════════════════════════════════════════════════
# API — EMOTION DETECTION  (face + text fusion)
# ════════════════════════════════════════════════════════════════

@app.route("/detect_emotion", methods=["POST"])
def detect_emotion():
    """
    Unified endpoint — handles face image and/or text in one call.
    Body (JSON):
      {
        "image"      : "data:image/jpeg;base64,…",   # optional
        "text"       : "I don't understand this",    # optional
        "student_id" : "student_1"
      }
    Returns:
      { face_emotion, text_emotion, final_emotion, suggestion, is_alert }
    """
    try:
        data       = request.get_json() or {}
        student_id = data.get("student_id", "anonymous")
        image_b64  = data.get("image", "")
        text_input = data.get("text", "").strip()

        face_emo = None
        text_emo = None

        # ── Face detection ────────────────────────────────────────
        if image_b64:
            try:
                raw_bytes = base64.b64decode(image_b64.split(",")[-1])
                np_arr    = np.frombuffer(raw_bytes, np.uint8)
                frame     = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                if frame is not None:
                    face_emo = detect_emotion_from_frame(frame)
            except Exception as e:
                print(f"[FaceDetect] {e}")

        # ── Text analysis ─────────────────────────────────────────
        if text_input:
            text_emo = analyze_text_emotion(text_input)

        # ── Fusion ────────────────────────────────────────────────
        final_emo  = fuse_emotions(face_emo, text_emo)
        suggestion = get_suggestion(final_emo)
        alert      = is_alert_emotion(final_emo)

        # ── Persist to DB ─────────────────────────────────────────
        source = "both" if (image_b64 and text_input) else ("camera" if image_b64 else "text")
        db_insert(student_id, face_emo, text_emo, final_emo, source)

        return jsonify({
            "face_emotion":  face_emo  or "–",
            "text_emotion":  text_emo  or "–",
            "final_emotion": final_emo,
            "suggestion":    suggestion,
            "is_alert":      alert,
            "student_id":    student_id,
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# Backward-compatible alias (old frontend used /api/detect_emotion)
@app.route("/api/detect_emotion", methods=["POST"])
def api_detect_emotion_alias():
    return detect_emotion()

# Backward-compatible text alias
@app.route("/api/analyze_text", methods=["POST"])
def api_analyze_text():
    data = request.get_json() or {}
    text = data.get("text", "").strip()
    emo  = analyze_text_emotion(text) if text else "neutral"
    db_insert(data.get("student_id", "anonymous"), None, emo, emo, "text")
    return jsonify({"emotion": emo, "status": "logged"})


# ════════════════════════════════════════════════════════════════
# API — ALERTS
# ════════════════════════════════════════════════════════════════

@app.route("/api/alerts", methods=["GET"])
def api_alerts():
    """
    Returns a list of recent alert-worthy records (confused / frustrated / sad).
    """
    rows = db_fetch_all()
    alerts = [
        r for r in rows
        if is_alert_emotion(r.get("final_emotion", ""))
    ][:20]   # latest 20 alerts

    return jsonify({
        "alerts": alerts,
        "alert_count": len(alerts),
        "total_records": len(rows),
    })


# ════════════════════════════════════════════════════════════════
# API — SUGGESTIONS
# ════════════════════════════════════════════════════════════════

@app.route("/api/suggestions", methods=["GET"])
def api_suggestions():
    """
    Returns the current dominant emotion and its teaching suggestion.
    """
    rows = db_fetch_all()
    if not rows:
        return jsonify({
            "dominant_emotion": "N/A",
            "suggestion": "No data yet. Start a session!",
            "emotion_counts": {},
        })

    # Count final_emotions
    counts = {}
    for r in rows:
        e = r.get("final_emotion", "neutral")
        counts[e] = counts.get(e, 0) + 1

    dominant   = max(counts, key=counts.get)
    suggestion = get_suggestion(dominant)

    return jsonify({
        "dominant_emotion": dominant,
        "suggestion":       suggestion,
        "emotion_counts":   counts,
        "total":            len(rows),
    })


# ════════════════════════════════════════════════════════════════
# API — EMOTION TREND  (last 10 records)
# ════════════════════════════════════════════════════════════════

@app.route("/api/emotion-trend", methods=["GET"])
def api_emotion_trend():
    """
    Returns the last 10 emotion records for the trend chart.
    Optionally filter by student_id via ?student_id=xxx
    """
    student_id = request.args.get("student_id")
    rows = db_fetch_recent(20)   # fetch 20, filter down to 10

    if student_id:
        rows = [r for r in rows if r.get("student_id") == student_id]

    trend = rows[-10:]   # keep last 10

    # Build a simple label list for the chart
    labels  = [r["timestamp"][11:19] for r in trend]
    emotions = [r["final_emotion"] for r in trend]

    return jsonify({
        "trend":   trend,
        "labels":  labels,
        "emotions": emotions,
    })


# ════════════════════════════════════════════════════════════════
# API — STUDENTS SUMMARY
# ════════════════════════════════════════════════════════════════

@app.route("/api/students-summary", methods=["GET"])
def api_students_summary():
    """
    Returns per-student latest emotion and aggregate counts.
    """
    rows = db_fetch_all()
    if not rows:
        return jsonify({
            "total_students": 0,
            "students": [],
            "emotion_counts": {},
        })

    # Latest emotion per student
    seen = {}
    for r in rows:
        sid = r.get("student_id", "unknown")
        if sid not in seen:
            seen[sid] = r   # rows are newest-first

    students = list(seen.values())

    # Count emotions across ALL readings (not just latest per student)
    all_emotions = [r.get("final_emotion", "neutral") for r in rows]
    emotion_counts = {}
    for e in all_emotions:
        emotion_counts[e] = emotion_counts.get(e, 0) + 1

    total = len(students)
    # e.g. "3/5 students are confused"
    summaries = {}
    for e, cnt in emotion_counts.items():
        # count distinct students whose LATEST emotion is e
        per_student = sum(1 for s in students if s.get("final_emotion") == e)
        summaries[e] = {"count": per_student, "total": total}

    return jsonify({
        "total_students":  total,
        "students":        students,
        "emotion_counts":  emotion_counts,
        "per_student_summary": summaries,
    })


# ════════════════════════════════════════════════════════════════
# API — FULL ANALYTICS  (used by original dashboard)
# ════════════════════════════════════════════════════════════════

@app.route("/api/analytics", methods=["GET"])
def api_analytics():
    """Combined analytics endpoint — used by dashboard for all panels."""
    rows = db_fetch_all()
    recent = db_fetch_recent(20)

    if not rows:
        return jsonify({
            "total": 0,
            "distribution": {},
            "percentages": {},
            "dominant_emotion": "N/A",
            "suggestion": "No data yet.",
            "trend": [],
            "alert_count": 0,
        })

    total = len(rows)
    counts = {}
    for r in rows:
        e = r.get("final_emotion", "neutral")
        counts[e] = counts.get(e, 0) + 1

    percentages = {e: round((c / total) * 100, 1) for e, c in counts.items()}
    dominant    = max(counts, key=counts.get)
    suggestion  = get_suggestion(dominant)
    alert_count = sum(1 for r in rows if is_alert_emotion(r.get("final_emotion", "")))

    return jsonify({
        "total":            total,
        "distribution":     counts,
        "percentages":      percentages,
        "dominant_emotion": dominant,
        "suggestion":       suggestion,
        "trend":            recent,
        "alert_count":      alert_count,
    })


# ════════════════════════════════════════════════════════════════
# API — CLEAR SESSION
# ════════════════════════════════════════════════════════════════

@app.route("/api/clear", methods=["POST"])
def api_clear():
    db_clear()
    return jsonify({"status": "cleared"})


# ════════════════════════════════════════════════════════════════
# MAIN
# ════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    init_db()   # ensure tables exist
    print("\n" + "═"*55)
    print("  🧠 Emotion-Aware AI Classroom Monitoring System")
    print("═"*55)
    print("  🎓 Student Page     → http://127.0.0.1:5000/")
    print("  📊 Teacher Dashboard → http://127.0.0.1:5000/dashboard")
    print("═"*55 + "\n")
    app.run(debug=True, host="0.0.0.0", port=5000)
