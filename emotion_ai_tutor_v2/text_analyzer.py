"""
text_analyzer.py
─────────────────
Sentiment analysis on student text input.
Maps polarity → learning-context emotion label.
Primary: TextBlob  |  Fallback: transformers
"""

try:
    from textblob import TextBlob
    USE_TEXTBLOB = True
    print("[TextAnalyzer] Using TextBlob backend.")
except ImportError:
    USE_TEXTBLOB = False

_hf_pipeline = None
if not USE_TEXTBLOB:
    try:
        from transformers import pipeline as hf_pipeline
        _hf_pipeline = hf_pipeline(
            "sentiment-analysis",
            model="distilbert-base-uncased-finetuned-sst-2-english",
        )
        USE_TRANSFORMERS = True
        print("[TextAnalyzer] Using HuggingFace transformers.")
    except Exception:
        USE_TRANSFORMERS = False
else:
    USE_TRANSFORMERS = False

# ── Keyword lists ────────────────────────────────────────────────
CONFUSED_KEYWORDS  = ["don't understand","do not understand","confused","unclear",
                       "makes no sense","lost","can't follow","cannot follow","difficult","hard to"]
FRUSTRATED_KEYWORDS= ["frustrated","annoying","hate","terrible","horrible",
                       "waste of time","pointless","useless","too hard","impossible","give up"]
BORED_KEYWORDS     = ["bored","boring","not interested","same thing","repetitive",
                       "already know","too easy","slow"]
SAD_KEYWORDS       = ["sad","unhappy","upset","depressed","down","low","miserable"]
ENGAGED_KEYWORDS   = ["interesting","love this","makes sense","got it","understand now",
                       "clear","great","awesome","finally","click","aha"]


def _keyword_check(text: str) -> str | None:
    lower = text.lower()
    for kw in CONFUSED_KEYWORDS:
        if kw in lower: return "confused"
    for kw in FRUSTRATED_KEYWORDS:
        if kw in lower: return "frustrated"
    for kw in BORED_KEYWORDS:
        if kw in lower: return "bored"
    for kw in SAD_KEYWORDS:
        if kw in lower: return "sad"
    for kw in ENGAGED_KEYWORDS:
        if kw in lower: return "engaged"
    return None


def _polarity_to_emotion(polarity: float) -> str:
    if polarity >= 0.3:  return "engaged"
    if polarity <= -0.5: return "frustrated"
    if polarity <= -0.2: return "confused"
    if polarity <= -0.05: return "sad"
    return "neutral"


def analyze_text_emotion(text: str) -> str:
    if not text or not text.strip():
        return "neutral"

    kw = _keyword_check(text)
    if kw:
        return kw

    if USE_TEXTBLOB:
        try:
            return _polarity_to_emotion(TextBlob(text).sentiment.polarity)
        except Exception:
            return "neutral"

    if USE_TRANSFORMERS and _hf_pipeline:
        try:
            result = _hf_pipeline(text[:512])[0]
            label, score = result["label"].upper(), result["score"]
            if label == "POSITIVE" and score > 0.7: return "engaged"
            if label == "NEGATIVE" and score > 0.8: return "frustrated"
            if label == "NEGATIVE": return "confused"
            return "neutral"
        except Exception:
            return "neutral"

    return "neutral"
