/**
 * dashboard.js — Teacher Dashboard (v2)
 * ───────────────────────────────────────
 * Fetches multiple API endpoints and renders:
 *   1. Stat cards
 *   2. Smart Alerts panel
 *   3. Pie + Bar charts (emotion distribution)
 *   4. Trend line chart (last 10 readings)
 *   5. AI Teaching Suggestion
 *   6. Student Summary
 *   7. Recent log table
 *
 * Auto-refreshes every 8 seconds.
 */

"use strict";

// ── Colour + emoji maps ───────────────────────────────────────
const EMO_COLOR = {
  engaged:"#4dffc3", confused:"#74b0ff", frustrated:"#ff6b6b",
  bored:"#ffd166",   sad:"#c084fc",      neutral:"#8a93ad",
};
const EMOJI = {
  engaged:"😊", confused:"😕", frustrated:"😤",
  bored:"😴",   sad:"😢",      neutral:"😐",
};
const ALERT_EMOTIONS = new Set(["confused","frustrated","sad"]);

// ── Chart instances ───────────────────────────────────────────
let pieChart   = null;
let barChart   = null;
let trendChart = null;

// ── DOM shortcuts ─────────────────────────────────────────────
const $  = (id) => document.getElementById(id);
const refreshBtn  = $("refreshBtn");
const clearBtn    = $("clearBtn");
const lastUpdateEl = $("lastUpdate");

// ═══════════════════════════════════════════════════════════
// MASTER REFRESH — calls all endpoints in parallel
// ═══════════════════════════════════════════════════════════
async function refreshAll() {
  try {
    const [analytics, alerts, suggestions, trend, students] = await Promise.all([
      fetch("/api/analytics").then(r => r.json()),
      fetch("/api/alerts").then(r => r.json()),
      fetch("/api/suggestions").then(r => r.json()),
      fetch("/api/emotion-trend").then(r => r.json()),
      fetch("/api/students-summary").then(r => r.json()),
    ]);

    renderStatCards(analytics, students);
    renderAlerts(alerts);
    renderPieChart(analytics);
    renderBarChart(analytics);
    renderTrendChart(trend);
    renderSuggestion(suggestions);
    renderStudentSummary(students);
    renderLogTable(analytics.trend || []);

    lastUpdateEl.textContent = "Updated: " + new Date().toLocaleTimeString();
  } catch (err) {
    console.error("[Dashboard] Refresh error:", err);
  }
}

// ═══════════════════════════════════════════════════════════
// 1. STAT CARDS
// ═══════════════════════════════════════════════════════════
function renderStatCards(analytics, students) {
  $("totalCount").textContent    = analytics.total || 0;
  $("dominantEmotion").textContent = analytics.dominant_emotion || "N/A";
  $("dominantIcon").textContent  = EMOJI[analytics.dominant_emotion] || "–";
  $("alertCount").textContent    = analytics.alert_count || 0;
  $("totalStudents").textContent = students.total_students || 0;
}

// ═══════════════════════════════════════════════════════════
// 2. SMART ALERTS PANEL
// ═══════════════════════════════════════════════════════════
function renderAlerts(data) {
  const alertBadge = $("alertBadge");
  const alertsList = $("alertsList");
  const alerts     = data.alerts || [];

  alertBadge.textContent = alerts.length;

  if (!alerts.length) {
    alertsList.innerHTML = `<div class="empty-panel">✅ No alerts — all students appear fine!</div>`;
    return;
  }

  // Show latest 8 alerts
  alertsList.innerHTML = alerts.slice(0, 8).map(a => {
    const emo     = a.final_emotion || "neutral";
    const ts      = (a.timestamp || "").replace("T"," ").slice(0,19);
    const action  = getAlertAction(emo);
    return `
      <div class="alert-item">
        <div class="alert-emoji">${EMOJI[emo] || "⚠️"}</div>
        <div class="alert-body">
          <div class="alert-title">⚠️ Student ${a.student_id} — ${emo.toUpperCase()}</div>
          <div class="alert-action">${action}</div>
          <div class="alert-meta">${ts} · source: ${a.source || "–"}</div>
        </div>
      </div>
    `;
  }).join("");
}

function getAlertAction(emotion) {
  const actions = {
    confused:    "Suggested: Re-explain the topic with a simpler example.",
    frustrated:  "Suggested: Pause, breathe, and re-engage the student.",
    sad:         "Suggested: Offer encouragement — check in privately.",
  };
  return actions[emotion] || "Monitor and adjust as needed.";
}

// ═══════════════════════════════════════════════════════════
// 3. PIE CHART
// ═══════════════════════════════════════════════════════════
function renderPieChart(data) {
  const ctx    = $("pieChart").getContext("2d");
  const emots  = Object.keys(data.distribution || {});
  const values = emots.map(e => data.distribution[e]);
  const colors = emots.map(e => EMO_COLOR[e] || "#555");

  if (pieChart) pieChart.destroy();
  if (!emots.length) return;

  pieChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: emots.map(cap),
      datasets: [{ data: values, backgroundColor: colors,
        borderColor: "#161921", borderWidth: 3, hoverOffset: 8 }],
    },
    options: {
      responsive: true, maintainAspectRatio: true, cutout: "62%",
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: {
          label: ctx => ` ${ctx.label}: ${data.percentages?.[ctx.label.toLowerCase()] || 0}%`
        }},
      },
    },
  });

  // Custom legend
  $("pieLegend").innerHTML = emots.map(e => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${EMO_COLOR[e]}"></div>
      <span>${e} (${data.percentages?.[e] ?? 0}%)</span>
    </div>
  `).join("");
}

// ═══════════════════════════════════════════════════════════
// 4. BAR CHART
// ═══════════════════════════════════════════════════════════
function renderBarChart(data) {
  const ctx    = $("barChart").getContext("2d");
  const emots  = Object.keys(data.distribution || {});
  const values = emots.map(e => data.distribution[e]);
  const colors = emots.map(e => EMO_COLOR[e] || "#555");

  if (barChart) barChart.destroy();
  if (!emots.length) return;

  barChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: emots.map(cap),
      datasets: [{ data: values,
        backgroundColor: colors.map(c => c + "99"),
        borderColor: colors, borderWidth: 2, borderRadius: 6 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: "#2a2f3e" }, ticks: { color: "#6b7591", font: { family: "Space Mono", size: 10 } } },
        y: { beginAtZero: true, grid: { color: "#2a2f3e" },
          ticks: { color: "#6b7591", font: { family: "Space Mono", size: 10 }, stepSize: 1 } },
      },
    },
  });
}

// ═══════════════════════════════════════════════════════════
// 5. TREND LINE CHART  (last 10 readings)
// ═══════════════════════════════════════════════════════════
// We map emotions to numeric y-values for the line chart.
const EMO_SCORE = { engaged:5, neutral:4, bored:3, confused:2, sad:1, frustrated:0 };

function renderTrendChart(data) {
  const ctx     = $("trendChart").getContext("2d");
  const records = data.trend || [];
  const labels  = records.map(r => r.timestamp ? r.timestamp.slice(11,19) : "");
  const values  = records.map(r => EMO_SCORE[r.final_emotion] ?? 3);
  const ptColors = records.map(r => EMO_COLOR[r.final_emotion] || "#8a93ad");

  if (trendChart) trendChart.destroy();
  if (!records.length) return;

  trendChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        data: values,
        borderColor: "#4dffc3",
        backgroundColor: "rgba(77,255,195,0.07)",
        pointBackgroundColor: ptColors,
        pointBorderColor: ptColors,
        pointRadius: 6, pointHoverRadius: 8,
        tension: 0.35, fill: true,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const emo = records[ctx.dataIndex]?.final_emotion || "";
              return ` ${EMOJI[emo] || ""} ${emo}`;
            },
          },
        },
      },
      scales: {
        x: { grid: { color: "#2a2f3e" }, ticks: { color: "#6b7591", font: { family: "Space Mono", size: 9 } } },
        y: {
          min: -0.5, max: 5.5,
          grid: { color: "#2a2f3e" },
          ticks: {
            color: "#6b7591", font: { family: "Space Mono", size: 9 },
            stepSize: 1,
            callback: (val) => {
              const map = { 5:"Engaged",4:"Neutral",3:"Bored",2:"Confused",1:"Sad",0:"Frustrated" };
              return map[val] || "";
            },
          },
        },
      },
    },
  });

  // Sequence chips below chart
  $("trendSequence").innerHTML = records.map(r => {
    const e = r.final_emotion || "neutral";
    return `<span class="trend-chip em-${e}" style="color:${EMO_COLOR[e]};border-color:${EMO_COLOR[e]}">
      ${EMOJI[e] || ""} ${e}
    </span>`;
  }).join(`<span style="color:#6b7591;font-size:0.8rem"> → </span>`);
}

// ═══════════════════════════════════════════════════════════
// 6. AI SUGGESTION PANEL
// ═══════════════════════════════════════════════════════════
function renderSuggestion(data) {
  $("sugDominant").textContent = (EMOJI[data.dominant_emotion] || "") + " " + (data.dominant_emotion || "N/A");
  $("sugText").textContent     = data.suggestion || "No suggestion yet.";

  // Also render per-emotion count bars below suggestion
  const counts  = data.emotion_counts || {};
  const total   = data.total || 1;
  const existing = document.getElementById("emoCountBars");
  if (existing) existing.remove();

  if (Object.keys(counts).length) {
    const wrap = document.createElement("div");
    wrap.id = "emoCountBars";
    wrap.style.marginTop = "1rem";

    Object.entries(counts).sort((a,b) => b[1]-a[1]).forEach(([emo, cnt]) => {
      const pct = Math.round((cnt/total)*100);
      wrap.innerHTML += `
        <div class="emo-summary-row">
          <span class="eso-label">${EMOJI[emo]||""} ${emo}</span>
          <div class="eso-bar-wrap">
            <div class="eso-bar" style="width:${pct}%;background:${EMO_COLOR[emo]||'#555'}"></div>
          </div>
          <span class="eso-count">${cnt} (${pct}%)</span>
        </div>
      `;
    });

    document.querySelector(".suggestion-body").appendChild(wrap);
  }
}

// ═══════════════════════════════════════════════════════════
// 7. STUDENT SUMMARY
// ═══════════════════════════════════════════════════════════
function renderStudentSummary(data) {
  const grid     = $("studentSummaryGrid");
  const students = data.students || [];
  const summary  = data.per_student_summary || {};

  if (!students.length) {
    grid.innerHTML = `<div class="empty-panel">No student data yet.</div>`;
    return;
  }

  // Per-student cards
  let html = students.slice(0, 20).map(s => {
    const emo = s.final_emotion || "neutral";
    const ts  = (s.timestamp||"").replace("T"," ").slice(11,19);
    return `
      <div class="student-card">
        <div class="sc-id">${s.student_id || "?"}</div>
        <div class="sc-emo em-badge em-${emo}">${EMOJI[emo]||""} ${emo}</div>
        <div class="sc-time">${ts}</div>
      </div>
    `;
  }).join("");

  // Summary line e.g. "3/5 students confused"
  const summaryLines = Object.entries(summary)
    .filter(([,v]) => v.count > 0)
    .sort((a,b) => b[1].count - a[1].count)
    .map(([emo, v]) => `<span class="em-badge em-${emo}">${EMOJI[emo]||""} ${v.count}/${v.total} ${emo}</span>`)
    .join(" ");

  grid.innerHTML = `
    <div style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.8rem">${summaryLines}</div>
    ${html}
  `;
}

// ═══════════════════════════════════════════════════════════
// 8. LOG TABLE
// ═══════════════════════════════════════════════════════════
function renderLogTable(trend) {
  const tbody = $("logBody");
  if (!trend.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-row">No data yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = [...trend].reverse().slice(0, 30).map((r, i) => {
    const fe = r.face_emotion  || "–";
    const te = r.text_emotion  || "–";
    const fi = r.final_emotion || "neutral";
    const ts = (r.timestamp||"").replace("T"," ").slice(0,19);
    return `
      <tr>
        <td>${i+1}</td>
        <td>${r.student_id||"–"}</td>
        <td>${fe !== "–" ? `<span class="em-badge em-${fe}">${EMOJI[fe]||""} ${fe}</span>` : "–"}</td>
        <td>${te !== "–" ? `<span class="em-badge em-${te}">${EMOJI[te]||""} ${te}</span>` : "–"}</td>
        <td><span class="em-badge em-${fi}">${EMOJI[fi]||""} ${fi}</span></td>
        <td>${r.source||"–"}</td>
        <td>${ts}</td>
      </tr>
    `;
  }).join("");
}

// ── Utility ───────────────────────────────────────────────────
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ── Controls ──────────────────────────────────────────────────
refreshBtn.addEventListener("click", () => {
  refreshAll();
  refreshBtn.textContent = "↺ …";
  setTimeout(() => (refreshBtn.textContent = "↺ Refresh"), 700);
});

clearBtn.addEventListener("click", async () => {
  if (!confirm("Clear ALL emotion data and start a fresh session?")) return;
  await fetch("/api/clear", { method: "POST" });
  refreshAll();
});

// ── Auto-refresh every 8 seconds ─────────────────────────────
refreshAll();
setInterval(refreshAll, 8000);
