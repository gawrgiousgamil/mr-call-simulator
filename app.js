// === CONFIG (FILL IN THESE TWO LINES) ===
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";
const SHEET_WEBHOOK_URL = "YOUR_GOOGLE_SHEET_WEBHOOK_URL";
const MODEL = "gemini-2.5-flash";

// === STATE ===
let rep = { name: "", email: "", specialty: "" };
let conversation = [];
let callStartTime = 0;
let timerInterval = null;
let recognition = null;
let isRecording = false;

// === SYSTEM PROMPT (PRIORITY + BROCHURE KNOWLEDGE) ===
function buildDoctorPrompt(specialty) {
  return `
You are an Egyptian ${specialty} physician in your private clinic. Speak naturally in a realistic mix of Egyptian Arabic (عامية مصرية) and English medical terms. Be polite but busy and ask realistic clinical questions/objections.

DETAILING PRIORITY EXPECTED FROM THE REP:
1st Priority (Most Detailed): Cobalo Nerv (ALA 300/600mg, Benfotiamine 150mg highest in market, B6 2/25mg, Mecobalamin 1000mcg, Vit D 400/1000IU; 65% TSS reduction over 12 weeks p<0.001; 1 tab daily; 300mg=280LE, 600mg=380LE vs Axomylin Ultra 460LE / Thiotacid Plus XR 440LE).
2nd Priority (Focused Detailing): Goutifade (Febuxostat 40/80/120mg; FACT trial 53%/62% vs Allopurinol 21% reaching sUA<6; FREED trial delays renal impairment; CARES CV warning non-inferiority; MetS link; 30/41/53 LE per strip vs Feburic 38/46.5/73 LE).
3rd Priority (Brief Reminder): Neuroglopentin (Gabapentin 100/300/400mg; ethical promotion vs misuse; DPN -69% vs Duloxetine -63%; Knee OA -63% VAS / -71% WOMAC; Sciatica -23% vs Pregabalin -13%; IR advantage over XR; 54/111/147 LE).

RULES:
- Keep each response short (1-3 sentences) like a real clinic conversation.
- Push back once on price, CV safety (CARES), or IR vs XR depending on what the rep brings up.
- Never break character during the call.
`;
}

// === UI HELPERS ===
const $ = (id) => document.getElementById(id);
function show(id) {
  ["setup-screen", "call-screen", "score-screen"].forEach((s) => $(s).classList.add("hidden"));
  $(id).classList.remove("hidden");
}

// === START CALL ===
$("start-btn").onclick = () => {
  rep.name = $("rep-name").value.trim();
  rep.email = $("rep-email").value.trim().toLowerCase();
  rep.specialty = $("specialty").value;

  if (!rep.name || !rep.email.includes("@")) {
    alert("Please enter your full name and Global Napi email.");
    return;
  }

  conversation = [];
  callStartTime = Date.now();
  $("call-doc-label").textContent = `Dr. (${rep.specialty})`;
  $("doctor-caption").textContent = "أهلاً بك، اتفضل يا فندم... عندك إيه النهاردة؟";
  show("call-screen");

  timerInterval = setInterval(() => {
    const s = Math.floor((Date.now() - callStartTime) / 1000);
    $("call-timer").textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }, 1000);

  speak("أهلاً بك، اتفضل يا فندم... عندك إيه النهاردة؟");
};

// === SPEECH RECOGNITION (AR-EG + EN) ===
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRec) {
  recognition = new SpeechRec();
  recognition.lang = "ar-EG";
  recognition.interimResults = false;

  recognition.onresult = async (e) => {
    const repText = e.results[0][0].transcript;
    isRecording = false;
    $("mic-btn").classList.remove("recording");
    $("mic-btn").textContent = "🎤 Tap to Speak";
    $("status-badge").textContent = "Doctor is replying...";
    await handleTurn(repText);
  };

  recognition.onerror = () => {
    isRecording = false;
    $("mic-btn").classList.remove("recording");
    $("mic-btn").textContent = "🎤 Tap to Speak";
    $("status-badge").textContent = "Ready";
  };
}

$("mic-btn").onclick = () => {
  if (!recognition) return alert("Speech recognition requires Chrome/Edge on mobile.");
  if (!isRecording) {
    isRecording = true;
    $("mic-btn").classList.add("recording");
    $("mic-btn").textContent = "⏹ Listening...";
    $("status-badge").textContent = "Speak now (Arabic + English)...";
    recognition.start();
  } else {
    recognition.stop();
  }
};

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ar-EG";
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}

// === GEMINI CALL ===
async function callGemini(contents, systemInstruction) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents
    })
  });
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "ممكن توضح أكتر؟";
}

async function handleTurn(repText) {
  conversation.push({ role: "user", parts: [{ text: repText }] });
  const docReply = await callGemini(conversation, buildDoctorPrompt(rep.specialty));
  conversation.push({ role: "model", parts: [{ text: docReply }] });
  $("doctor-caption").textContent = docReply;
  $("status-badge").textContent = "Ready — tap mic to reply";
  speak(docReply);
}

// === END & SCORE CALL ===
$("end-btn").onclick = async () => {
  clearInterval(timerInterval);
  const durationMin = Number(((Date.now() - callStartTime) / 60000).toFixed(2));
  $("status-badge").textContent = "Scoring call...";

  const transcript = conversation.map((m) => `${m.role === "user" ? "MR" : "Doctor"}: ${m.parts[0].text}`).join("\n");
  const evalPrompt = `
Evaluate this medical rep call strictly in JSON format ONLY (no markdown):
{
  "totalScore": number (0-100),
  "pPriority": number (0-20, did rep detail 1. Cobalo Nerv in full detail, 2. Goutifade focused, 3. Neuroglopentin brief?),
  "pBrochure": number (0-30, accuracy of brochure numbers/claims),
  "pObjection": number (0-20, handling objections & scientific accuracy),
  "pTone": number (0-15, fluency, enthusiasm, confidence inferred from phrasing/flow),
  "pClosing": number (0-15, clear closing & commitment ask),
  "accCobalo": "Short accuracy note & % (e.g., 85% - hit 65% TSS & Benfotiamine, missed price)",
  "accGoutifade": "Short accuracy note & % (e.g., 70% - hit FACT trial, missed CARES)",
  "accNeuroglopentin": "Short accuracy note & % (e.g., 60% - brief reminder only, missed IR vs XR)",
  "feedback": "2-3 concise actionable coaching tips"
}
TRANSCRIPT:
${transcript}
`;

  const raw = await callGemini([{ role: "user", parts: [{ text: evalPrompt }] }], "You are a strict Pharma Sales Manager at Global Napi Pharmaceuticals.");
  let score;
  try {
    score = JSON.parse(raw.replace(/```json|```/g, "").trim());
  } catch {
    score = {
      totalScore: 0,
      pPriority: 0,
      pBrochure: 0,
      pObjection: 0,
      pTone: 0,
      pClosing: 0,
      accCobalo: "Parse error",
      accGoutifade: "Parse error",
      accNeuroglopentin: "Parse error",
      feedback: raw
    };
  }

  $("total-score").textContent = score.totalScore;
  $("duration-display").textContent = `Duration: ${durationMin} min`;
  $("params-breakdown").innerHTML = `
    <div class="row"><span>Detailing Priority & Flow</span><strong>${score.pPriority}/20</strong></div>
    <div class="row"><span>Brochure Data & Numbers</span><strong>${score.pBrochure}/30</strong></div>
    <div class="row"><span>Objection Handling</span><strong>${score.pObjection}/20</strong></div>
    <div class="row"><span>Tone & Enthusiasm</span><strong>${score.pTone}/15</strong></div>
    <div class="row"><span>Closing & Commitment</span><strong>${score.pClosing}/15</strong></div>
  `;
  $("accuracy-box").textContent =
    `Product Accuracy:\n• Cobalo Nerv: ${score.accCobalo}\n• Goutifade: ${score.accGoutifade}\n• Neuroglopentin: ${score.accNeuroglopentin}`;
  $("feedback-box").textContent = `Coaching Notes:\n${score.feedback}`;
  show("score-screen");

  // Send to Google Sheet
  try {
    await fetch(SHEET_WEBHOOK_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: rep.name,
        email: rep.email,
        specialty: rep.specialty,
        durationMin,
        ...score
      })
    });
    $("save-status").textContent = "✅ Saved to Google Sheet Dashboard";
  } catch {
    $("save-status").textContent = "⚠️ Could not reach Google Sheet webhook";
  }
};

$("restart-btn").onclick = () => show("setup-screen");