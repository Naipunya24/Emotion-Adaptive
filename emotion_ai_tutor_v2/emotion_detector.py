"""
emotion_detector.py
───────────────────
Facial emotion detection using DeepFace (primary) with FER as fallback.
Maps raw emotion labels → learning-context labels.
"""

import cv2
import numpy as np

# ── Emotion mapping: raw → learning context ──────────────────────────
EMOTION_MAP = {
    "happy":     "engaged",
    "surprise":  "engaged",
    "sad":       "sad",
    "fear":      "confused",
    "angry":     "frustrated",
    "disgust":   "frustrated",
    "neutral":   "neutral",
}


def _map_emotion(raw_emotion: str) -> str:
    return EMOTION_MAP.get(raw_emotion.lower(), "neutral")


# ── Try importing DeepFace; fall back to FER ─────────────────────────
try:
    from deepface import DeepFace
    USE_DEEPFACE = True
    print("[EmotionDetector] Using DeepFace backend.")
except ImportError:
    USE_DEEPFACE = False
    print("[EmotionDetector] DeepFace not found, trying FER...")

if not USE_DEEPFACE:
    try:
        from fer import FER
        _fer_detector = FER(mtcnn=True)
        USE_FER = True
        print("[EmotionDetector] Using FER backend.")
    except ImportError:
        USE_FER = False
        print("[EmotionDetector] WARNING: No ML library found. Using fallback.")
else:
    USE_FER = False

_face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)


def detect_emotion_from_frame(frame: np.ndarray) -> str:
    if frame is None or frame.size == 0:
        return "neutral"

    # ── DeepFace ──────────────────────────────────────────────────────
    if USE_DEEPFACE:
        try:
            results = DeepFace.analyze(
                frame, actions=["emotion"],
                enforce_detection=False, silent=True
            )
            result = results[0] if isinstance(results, list) else results
            return _map_emotion(result.get("dominant_emotion", "neutral"))
        except Exception as e:
            print(f"[DeepFace] {e}")
            return "neutral"

    # ── FER ───────────────────────────────────────────────────────────
    if USE_FER:
        try:
            emotions = _fer_detector.detect_emotions(frame)
            if not emotions:
                return "neutral"
            top = emotions[0]["emotions"]
            return _map_emotion(max(top, key=top.get))
        except Exception as e:
            print(f"[FER] {e}")
            return "neutral"

    # ── Fallback ──────────────────────────────────────────────────────
    return "neutral"
