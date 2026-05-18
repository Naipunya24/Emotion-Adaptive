# 🧠 Emotion-Aware AI System — Real-Time Classroom Monitoring (v2)

> **Upgraded from v1.** All new features are additive — the existing structure is preserved.

---

## 📁 Project Structure

```
emotion_ai_tutor/
├── app.py                  ← UPDATED: 8 new API routes
├── emotion_detector.py     ← unchanged
├── text_analyzer.py        ← updated: added "sad" keyword group
├── fusion.py               ← NEW: multimodal 60%/40% emotion fusion
├── suggestions.py          ← NEW: AI teaching suggestions + alert logic
├── requirements.txt
├── emotions.db             ← auto-created: SQLite database on first run
├── templates/
│   ├── index.html          ← UPDATED: fusion panel, face+text+final display
│   └── dashboard.html      ← UPDATED: 5 new panels
└── static/
    ├── css/style.css       ← UPDATED: all new component styles
    └── js/
        ├── script.js       ← UPDATED: multimodal submit, fusion display
        └── dashboard.js    ← UPDATED: charts, alerts, students, trend
```

---

## ⚙️ Installation

```bash
# 1. Create & activate virtual environment
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Download TextBlob corpora (first time only)
python -m textblob.download_corpora

# 4. Run
python app.py
```

---

## 🚀 Running in VS Code

```bash
python app.py
```

Open:
- **Student page:**    http://127.0.0.1:5000/
- **Teacher dashboard:** http://127.0.0.1:5000/dashboard

---

## 🆕 New Features (v2)

### 1. Multimodal Emotion Fusion
- `fusion.py` combines face (60%) + text (40%) into one `final_emotion`
- Student page shows: **Face Emotion | Text Emotion | Final Emotion**
- "Capture + Analyse Together" button sends both at once

### 2. Smart Alert System
- Emotions `confused / frustrated / sad` trigger alerts
- Dashboard **🚨 Alerts Panel** shows: student ID, emotion, suggested action
- Alert count shown in stat card; refreshes every 8 s

### 3. AI Teaching Suggestions
- `suggestions.py` maps each emotion → specific teaching action
- **🧠 AI Suggestion Panel** shows dominant emotion + suggestion
- Per-emotion count bars show class breakdown

### 4. Emotion Trend Analysis
- SQLite stores every reading with timestamp
- `/api/emotion-trend` returns last 10 records
- **📈 Trend Line Chart** maps emotions to a Y-axis (Engaged=5 → Frustrated=0)
- Trend chip sequence shown below chart

### 5. Multi-Student Support
- Each browser tab generates a unique `student_id` (e.g. `S_AB12`)
- `/api/students-summary` returns per-student latest emotion
- **👨‍🎓 Student Summary** grid shows each student's current emotion
- Summary line: "3/5 students confused"

---

## 🔌 All API Endpoints

| Method | Route                  | Description                          |
|--------|------------------------|--------------------------------------|
| GET    | `/`                    | Student page                         |
| GET    | `/dashboard`           | Teacher dashboard                    |
| POST   | `/detect_emotion`      | **Unified** — face + text + fusion   |
| POST   | `/api/detect_emotion`  | Alias (backward compat)              |
| POST   | `/api/analyze_text`    | Text-only (backward compat)          |
| GET    | `/api/alerts`          | Recent alert-worthy records          |
| GET    | `/api/suggestions`     | Dominant emotion + teaching tip      |
| GET    | `/api/emotion-trend`   | Last 10 records for trend chart      |
| GET    | `/api/students-summary`| Per-student latest emotion           |
| GET    | `/api/analytics`       | Full aggregated stats                |
| POST   | `/api/clear`           | Reset all data                       |

---

## 🗃️ Database

SQLite file `emotions.db` is auto-created on first run.

Schema:
```sql
CREATE TABLE emotion_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id    TEXT,
  face_emotion  TEXT,
  text_emotion  TEXT,
  final_emotion TEXT,
  source        TEXT,
  timestamp     TEXT
);
```

To reset: click **Clear Session** on dashboard, or delete `emotions.db`.

---

## 🎯 Emotion Mapping

| Emotion    | Score | Alert? |
|------------|-------|--------|
| engaged    | 5     | No     |
| neutral    | 4     | No     |
| bored      | 3     | No     |
| confused   | 2     | ✅ Yes |
| sad        | 1     | ✅ Yes |
| frustrated | 0     | ✅ Yes |
