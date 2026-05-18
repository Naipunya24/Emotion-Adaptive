"""
fusion.py — Multimodal Emotion Fusion
======================================
Combines face emotion + text emotion into a single final emotion
using a weighted approach: 60% face weight, 40% text weight.

If only one source is available, use that source directly.
"""

# ── Numeric scores for each emotion ─────────────────────────────
# Higher = more "positive" (engaged), lower = more "negative"
EMOTION_SCORES = {
    "engaged":    2,
    "neutral":    1,
    "bored":      0,
    "confused":  -1,
    "frustrated": -2,
    "sad":        -2,
}

# ── Reverse map: score → closest label ──────────────────────────
# We snap the weighted score to the nearest emotion.
def _score_to_emotion(score: float) -> str:
    """Find the emotion label with the closest numeric score."""
    closest = min(EMOTION_SCORES, key=lambda e: abs(EMOTION_SCORES[e] - score))
    return closest


def fuse_emotions(face_emotion: str | None, text_emotion: str | None,
                  face_weight: float = 0.6, text_weight: float = 0.4) -> str:
    """
    Fuse face and text emotions into a single final emotion.

    Parameters
    ----------
    face_emotion : str or None   — emotion from camera (e.g. "confused")
    text_emotion : str or None   — emotion from text   (e.g. "frustrated")
    face_weight  : float         — weight for face (default 0.6 = 60%)
    text_weight  : float         — weight for text  (default 0.4 = 40%)

    Returns
    -------
    str — final emotion label
    """
    face_valid = face_emotion and face_emotion in EMOTION_SCORES
    text_valid = text_emotion and text_emotion in EMOTION_SCORES

    # ── Only one source available ─────────────────────────────
    if face_valid and not text_valid:
        return face_emotion
    if text_valid and not face_valid:
        return text_emotion
    if not face_valid and not text_valid:
        return "neutral"

    # ── Both sources available — weighted average ─────────────
    face_score = EMOTION_SCORES[face_emotion]
    text_score = EMOTION_SCORES[text_emotion]

    # Normalise weights so they always sum to 1.0
    total_w = face_weight + text_weight
    w_face  = face_weight / total_w
    w_text  = text_weight / total_w

    blended_score = (face_score * w_face) + (text_score * w_text)
    return _score_to_emotion(blended_score)
