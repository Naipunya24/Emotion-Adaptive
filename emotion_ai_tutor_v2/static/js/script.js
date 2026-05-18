/**
 * script.js — Student Page (v2)
 * ─────────────────────────────
 * Handles:
 *   - Webcam start + frame capture
 *   - Text input analysis
 *   - "Capture + Analyse Together" unified submission
 *   - Displaying Face / Text / Final emotions
 *   - Showing teacher suggestion and alert feedback
 */

"use strict";

// ── DOM refs ─────────────────────────────────────────────────
const video          = document.getElementById("video");
const snapshotCanvas = document.getElementById("snapshot");
const videoOverlay   = document.getElementById("video-overlay");
const startCameraBtn = document.getElementById("startCameraBtn");
const captureBtn     = document.getElementById("captureBtn");
const analyzeTextBtn = document.getElementById("analyzeTextBtn");
const submitBothBtn  = document.getElementById("submitBothBtn");
const textInput      = document.getElementById("textInput");
const charCountEl    = document.getElementById("charCount");
const toast          = document.getElementById("toast");

// Fusion panel outputs
const fuseFaceEl     = document.getElementById("fuseFace");
const fuseTextEl     = document.getElementById("fuseText");
const fuseFinalEl    = document.getElementById("fuseFinal");
const faceValueEl    = document.getElementById("faceValue");
const textValueEl    = document.getElementById("textValue");
const studentSugEl   = document.getElementById("studentSuggestion");
const suggestionText = document.getElementById("suggestionText");
const studentAlertEl = document.getElementById("studentAlert");
const studentIdDisp  = document.getElementById("studentIdDisplay");

// ── Student ID (random for this session) ─────────────────────
const STUDENT_ID = "S_" + Math.random().toString(36).slice(2, 6).toUpperCase();
studentIdDisp.textContent = "ID: " + STUDENT_ID;

// ── Emoji map ─────────────────────────────────────────────────
const EMOJI = {
  engaged: "😊", confused: "😕", frustrated: "😤",
  bored: "😴", sad: "😢", neutral: "😐",
};
const EMO_COLOR = {
  engaged:"#4dffc3", confused:"#74b0ff", frustrated:"#ff6b6b",
  bored:"#ffd166", sad:"#c084fc", neutral:"#8a93ad",
};

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("visible");
  setTimeout(() => toast.classList.remove("visible"), 2800);
}

// ── Capture current video frame as base64 JPEG ───────────────
function captureFrame() {
  if (!video.srcObject) return null;
  const ctx = snapshotCanvas.getContext("2d");
  snapshotCanvas.width  = video.videoWidth  || 640;
  snapshotCanvas.height = video.videoHeight || 480;
  ctx.drawImage(video, 0, 0, snapshotCanvas.width, snapshotCanvas.height);
  return snapshotCanvas.toDataURL("image/jpeg", 0.85);
}

// ── Update fusion panel ───────────────────────────────────────
function updateFusionPanel(data) {
  const faceEmo  = data.face_emotion  || "–";
  const textEmo  = data.text_emotion  || "–";
  const finalEmo = data.final_emotion || "–";

  fuseFaceEl.textContent  = (EMOJI[faceEmo]  || "") + " " + faceEmo;
  fuseTextEl.textContent  = (EMOJI[textEmo]  || "") + " " + textEmo;
  fuseFinalEl.textContent = (EMOJI[finalEmo] || "") + " " + finalEmo;

  // Colour the final value
  fuseFinalEl.style.color = EMO_COLOR[finalEmo] || "var(--text)";

  // Update mini-badges in cards
  if (faceValueEl) faceValueEl.textContent = (EMOJI[faceEmo] || "") + " " + faceEmo;
  if (textValueEl) textValueEl.textContent = (EMOJI[textEmo] || "") + " " + textEmo;

  // Show suggestion
  if (data.suggestion) {
    suggestionText.textContent = data.suggestion;
    studentSugEl.style.display = "flex";
  }

  // Show alert if struggling
  if (data.is_alert) {
    studentAlertEl.style.display = "block";
  } else {
    studentAlertEl.style.display = "none";
  }
}

// ═══════════════════════════════════════════════════════════
// CAMERA
// ═══════════════════════════════════════════════════════════
startCameraBtn.addEventListener("click", async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    video.srcObject = stream;
    videoOverlay.classList.add("hidden");
    captureBtn.disabled  = false;
    startCameraBtn.textContent = "Camera On ✓";
    startCameraBtn.disabled    = true;
    showToast("📷 Camera started!");
  } catch (err) {
    showToast("⚠️ Camera access denied. Check browser permissions.");
    console.error(err);
  }
});

// Face-only detect
captureBtn.addEventListener("click", async () => {
  const imageData = captureFrame();
  if (!imageData) { showToast("⚠️ Start the camera first."); return; }

  captureBtn.disabled = true;
  captureBtn.textContent = "Detecting…";

  try {
    const res  = await fetch("/detect_emotion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: imageData, student_id: STUDENT_ID }),
    });
    const data = await res.json();
    if (data.error) { showToast("⚠️ " + data.error); return; }
    updateFusionPanel(data);
    showToast("✅ Face: " + data.face_emotion);
  } catch (e) {
    showToast("⚠️ Server error."); console.error(e);
  } finally {
    captureBtn.disabled = false;
    captureBtn.textContent = "Detect Face";
  }
});

// ═══════════════════════════════════════════════════════════
// TEXT
// ═══════════════════════════════════════════════════════════
textInput.addEventListener("input", () => {
  charCountEl.textContent = textInput.value.length;
});

analyzeTextBtn.addEventListener("click", async () => {
  const text = textInput.value.trim();
  if (!text) { showToast("⚠️ Enter some text first."); return; }

  analyzeTextBtn.disabled = true;
  analyzeTextBtn.textContent = "Analysing…";

  try {
    const res  = await fetch("/detect_emotion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, student_id: STUDENT_ID }),
    });
    const data = await res.json();
    if (data.error) { showToast("⚠️ " + data.error); return; }
    updateFusionPanel(data);
    showToast("✅ Text: " + data.text_emotion);
  } catch (e) {
    showToast("⚠️ Server error."); console.error(e);
  } finally {
    analyzeTextBtn.disabled = false;
    analyzeTextBtn.textContent = "Analyse My Text";
  }
});

// ═══════════════════════════════════════════════════════════
// SUBMIT BOTH (multimodal fusion)
// ═══════════════════════════════════════════════════════════
submitBothBtn.addEventListener("click", async () => {
  const imageData = captureFrame();
  const text      = textInput.value.trim();

  if (!imageData && !text) {
    showToast("⚠️ Start camera OR enter text (or both).");
    return;
  }

  submitBothBtn.disabled = true;
  submitBothBtn.textContent = "⏳ Processing…";

  try {
    const body = { student_id: STUDENT_ID };
    if (imageData) body.image = imageData;
    if (text)      body.text  = text;

    const res  = await fetch("/detect_emotion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.error) { showToast("⚠️ " + data.error); return; }

    updateFusionPanel(data);
    showToast("🔀 Fusion complete → " + data.final_emotion.toUpperCase());
  } catch (e) {
    showToast("⚠️ Server error."); console.error(e);
  } finally {
    submitBothBtn.disabled = false;
    submitBothBtn.textContent = "📤 Capture + Analyse Together";
  }
});
