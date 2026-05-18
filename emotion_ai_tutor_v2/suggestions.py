"""
suggestions.py — AI Teaching Suggestions & Alert Logic
=======================================================
Maps a final_emotion to:
  1. A specific teaching suggestion for the teacher.
  2. A flag indicating whether an alert should fire.
"""

# ── Teaching suggestion map ───────────────────────────────────────────
SUGGESTIONS = {
    "confused": (
        "📚 Re-explain the concept using simpler language and worked examples. "
        "Ask: 'Can anyone tell me what they understood so far?'"
    ),
    "frustrated": (
        "⏸️ Pause the lesson and re-engage. Acknowledge difficulty: "
        "'I know this is tricky — let's slow down and take it step by step.'"
    ),
    "sad": (
        "💛 Provide encouragement. Simplify the explanation. "
        "Check in privately if possible: 'You're doing great — what part is hard?'"
    ),
    "bored": (
        "🎮 Introduce an interactive element — a quick quiz, a group discussion, "
        "or a real-world example to spark curiosity."
    ),
    "neutral": (
        "🔍 Class seems steady. Check understanding with a quick question "
        "before moving forward."
    ),
    "engaged": (
        "🚀 Students are engaged — great momentum! "
        "This is a good time to introduce the next concept or go deeper."
    ),
}

# ── Emotions that trigger an alert ────────────────────────────────────
ALERT_EMOTIONS = {"confused", "frustrated", "sad"}

# ── Alert messages per emotion ────────────────────────────────────────
ALERT_MESSAGES = {
    "confused":    "⚠️ Student appears confused — consider re-explaining the topic.",
    "frustrated":  "🚨 Student shows frustration — pause and re-engage immediately.",
    "sad":         "💔 Student seems distressed — offer encouragement or check in.",
}


def get_suggestion(emotion: str) -> str:
    """Return a teaching suggestion string for the given emotion."""
    return SUGGESTIONS.get(emotion.lower(), SUGGESTIONS["neutral"])


def is_alert_emotion(emotion: str) -> bool:
    """Return True if this emotion should trigger a teacher alert."""
    return emotion.lower() in ALERT_EMOTIONS


def get_alert_message(emotion: str) -> str | None:
    """Return the alert message for alert-worthy emotions, else None."""
    return ALERT_MESSAGES.get(emotion.lower())
