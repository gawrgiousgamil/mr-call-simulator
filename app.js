// ============================================================================
// PASTE YOUR GOOGLE APPS SCRIPT WEB APP URL (".../exec") ON LINE 4 BELOW:
// ============================================================================
const BACKEND_URL = "https://script.google.com/macros/s/AKfycbzq9yE2952-5pd-Jfj4MBH1TOBPklux04c4JLXQtjiXfRHscuUniCK7veIyCa75GBT5/exec";

// ============================================================================
// DOCTOR PERSONAS (ORTHO = ALL MALES; OTHER SPECIALTIES = MALE & FEMALE MIX)
// ============================================================================
const DOCTOR_POOL = {
  "Orthopedic": [
    { name: "Dr. Sherif El-Masry", gender: "male", voice: "Charon", avatar: "👨‍⚕️", title: "Consultant Orthopedic Surgeon", trait: "Busy clinic, direct, focuses on Sciatica, Knee OA (WOMAC/VAS), post-op pain, ACR gout flare criteria, and patient functionality." },
    { name: "Dr. Tarek Abdel-Rahman", gender: "male", voice: "Orus", avatar: "👨‍⚕️", title: "Professor of Orthopedics", trait: "Evidence-driven and skeptical; tests clinical trial numbers, Cobalo Nerv standard doses vs Thiotacid/Axomylin, and Gabapentin IR vs XR." },
    { name: "Dr. Khaled Mansour", gender: "male", voice: "Fenrir", avatar: "👨‍⚕️", title: "Orthopedic Specialist", trait: "Pragmatic, price-conscious for Egyptian patients, asks about strip/pack prices, Goutifade vs Allopurinol/Feburic, and co-prescription value." }
  ],
  "Diabetes / Endocrine": [
    { name: "Dr. Mona El-Shazly", gender: "female", voice: "Aoede", avatar: "👩‍⚕️", title: "Consultant Endocrinologist", trait: "Thorough and warm; focuses on Diabetic Neuropathy TSS score, Benfotiamine blocking AGEs, ALA hypoglycemia precaution, and Metabolic Syndrome with Hyperuricemia." },
    { name: "Dr. Hala Farouk", gender: "female", voice: "Kore", avatar: "👩‍⚕️", title: "Professor of Diabetes & Metabolism", trait: "Sharp academic; asks about p-values, Cobalo Nerv 65% TSS study, Neuroglopentin 69% vs Duloxetine 63%, and diabetic CKD renal safety." },
    { name: "Dr. Hany Soliman", gender: "male", voice: "Puck", avatar: "👨‍⚕️", title: "Senior Diabetologist", trait: "Fast-paced clinic; prioritizes once-daily compliance, B6 safety against neurotoxicity, Goutifade FREED renal protection, and patient cost." }
  ],
  "Internal Medicine": [
    { name: "Dr. Nadia Sabry", gender: "female", voice: "Leda", avatar: "👩‍⚕️", title: "Consultant of Internal Medicine", trait: "Careful clinician; pushes back on Febuxostat CARES cardiovascular safety, checks CKD stages & FREED trial, and values synergistic neuropathy care." },
    { name: "Dr. Mahmoud El-Kholy", gender: "male", voice: "Charon", avatar: "👨‍⚕️", title: "Consultant Internist", trait: "Treats polymorbid HTN/DM/CKD/Gout patients; asks about RAS activation, drug interactions (Azathioprine, antacids), and CrCl dosing." }
  ],
  "General Practitioner": [
    { name: "Dr. Sara Nabil", gender: "female", voice: "Zephyr", avatar: "👩‍⚕️", title: "Family Medicine & G.P.", trait: "Friendly, high-volume practice; cares strongly about affordability in LE, strip prices, once-daily adherence, and nocturnal pain-free sleep." },
    { name: "Dr. Omar Fawzy", gender: "male", voice: "Orus", avatar: "👨‍⚕️", title: "Senior Polyclinic G.P.", trait: "Very busy; wants clear practical differentiation from cheaper generics, ethical gabapentin positioning, and pharmacy availability." }
  ]
};

// Tiny silent WAV to unlock iOS Safari / Chrome mobile audio playback on tap
const SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

// === APP STATE ===
let rep = { name: "", email: "", specialty: "" };
let activePersona = null;
let history = [];
let vocalNotes = [];
let lastAudioBase64 = "";
let lastAudioMimeType = "";
let lastDoctorAudioUrl = "";

let callStartMs = 0;
let timerInterval = null;
let mediaStream = null;
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let isBusy = false;

let audioCtx = null;
let analyser = null;
let volRaf = null;

const $ = (id) => document.getElementById(id);

// ============================================================================
// 1. STARTUP CHECK & PERSONA PREVIEW
// ============================================================================
window.addEventListener("DOMContentLoaded", () => {
  updatePersonaPreview();
  $("specialty").addEventListener("change", updatePersonaPreview);
  checkBackendHealth();

  // Restore saved rep name/email on phone for convenience
  if (localStorage.getItem("gnp_rep_name")) $("rep-name").value = localStorage.getItem("gnp_rep_name");
  if (localStorage.getItem("gnp_rep_email")) $("rep-email").value = localStorage.getItem("gnp_rep_email");
});

function pickPersona(specialty) {
  const list = DOCTOR_POOL[specialty] || DOCTOR_POOL["Orthopedic"];
  return list[Math.floor(Math.random() * list.length)];
}

function updatePersonaPreview() {
  const sp = $("specialty").value;
  const list = DOCTOR_POOL[sp] || [];
  const names = list.map(d => `${d.avatar} ${d.name} (${d.gender === "female" ? "Female" : "Male"})`).join(" • ");
  $("persona-preview").innerHTML = `<strong>Clinic Pool for ${sp}:</strong><br>${names}`;
}

async function checkBackendHealth() {
  const pill = $("server-status");
  if (!BACKEND_URL || BACKEND_URL.indexOf("https://script.google.com") !== 0) {
    pill.className = "status-pill err";
    pill.textContent = "⚠️ Paste your Google Apps Script URL on Line 4 of app.js";
    return;
  }
  try {
    const res = await fetch(BACKEND_URL, { method: "GET", redirect: "follow" });
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      pill.className = "status-pill err";
      pill.textContent = "⚠️ Apps Script access must be set to 'Anyone' in Deploy settings";
      return;
    }
    const data = JSON.parse(text);
    if (data.ok && data.keyConfigured) {
      pill.className = "status-pill ok";
      pill.textContent = "✅ AI Voice Doctor & Google Sheet Connected";
    } else {
      pill.className = "status-pill err";
      pill.textContent = "⚠️ " + (data.message || "Set Gemini API Key in Code.gs");
    }
  } catch (err) {
    pill.className = "status-pill err";
    pill.textContent = "⚠️ Cannot reach Apps Script URL — check internet or deployment URL";
  }
}

function showScreen(id) {
  ["setup-screen", "call-screen", "score-screen"].forEach(s => $(s).classList.add("hidden"));
  $(id).classList.remove("hidden");
}

function showError(boxId, msg) {
  const el = $(boxId);
  if (!msg) {
    el.classList.add("hidden");
    el.textContent = "";
  } else {
    el.textContent = msg;
    el.classList.remove("hidden");
  }
}

// ============================================================================
// 2. AUDIO UNLOCK & WAV/PCM PLAYER (100% iOS SAFARI & ANDROID COMPATIBLE)
// ============================================================================
function unlockMobileAudio() {
  const audioEl = $("doctor-audio");
  audioEl.src = SILENT_WAV;
  audioEl.play().catch(() => {});
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function base64ToWavBlobUrl(base64, mimeType) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  // Check if already a complete RIFF WAV file
  const isRiff = bytes.length > 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;

  if (isRiff) {
    return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
  }

  // Otherwise wrap raw 16-bit signed little-endian 24kHz mono PCM into RIFF WAV
  const rateMatch = String(mimeType || "").match(/rate=(\d+)/);
  const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + bytes.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, bytes.length, true);

  return URL.createObjectURL(new Blob([header, bytes], { type: "audio/wav" }));
}

async function playDoctorVoice(base64, mimeType) {
  if (!base64) return;
  if (lastDoctorAudioUrl) URL.revokeObjectURL(lastDoctorAudioUrl);
  lastDoctorAudioUrl = base64ToWavBlobUrl(base64, mimeType);

  const audioEl = $("doctor-audio");
  audioEl.src = lastDoctorAudioUrl;
  $("replay-btn").disabled = false;

  setBadge("🔊 Doctor is speaking...", "speaking");
  audioEl.onended = () => {
    if (!isRecording && !isBusy) setBadge("🎙️ Your turn — Tap green button to speak", "");
  };
  try {
    await audioEl.play();
  } catch (err) {
    setBadge("Tap '🔊 Replay Voice' to hear Doctor, or continue speaking", "");
  }
}

$("replay-btn").addEventListener("click", () => {
  const audioEl = $("doctor-audio");
  if (lastDoctorAudioUrl) {
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  }
});

// ============================================================================
// 3. START CALL & DOCTOR VOICE GREETING
// ============================================================================
$("start-btn").addEventListener("click", async () => {
  showError("setup-error", "");
  rep.name = $("rep-name").value.trim();
  rep.email = $("rep-email").value.trim().toLowerCase();
  rep.specialty = $("specialty").value;

  if (!rep.name || !rep.email.includes("@")) {
    showError("setup-error", "Please enter your full name and your Global Napi email address.");
    return;
  }
  if (!BACKEND_URL || BACKEND_URL.indexOf("https://script.google.com") !== 0) {
    showError("setup-error", "Backend URL not configured yet. Paste your Apps Script URL on Line 4 of app.js.");
    return;
  }

  localStorage.setItem("gnp_rep_name", rep.name);
  localStorage.setItem("gnp_rep_email", rep.email);

  unlockMobileAudio();

  // Pre-request microphone permission cleanly
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  } catch (mErr) {
    // Allow continuing with warning if mic blocked
  }

  activePersona = pickPersona(rep.specialty);
  history = [];
  vocalNotes = [];
  lastAudioBase64 = "";
  lastAudioMimeType = "";

  $("doc-avatar").textContent = activePersona.avatar;
  $("doc-name").textContent = activePersona.name;
  $("doc-meta").textContent = `${activePersona.title} • ${activePersona.gender === "female" ? "Female Voice" : "Male Voice"}`;
  $("chat-log").innerHTML = "";
  $("turn-counter").textContent = "0 turns";
  $("replay-btn").disabled = true;
  showError("call-error", "");

  showScreen("call-screen");
  callStartMs = Date.now();
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    const sec = Math.floor((Date.now() - callStartMs) / 1000);
    $("call-timer").textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  }, 1000);

  isBusy = true;
  $("mic-btn").disabled = true;
  setBadge("🩺 Entering doctor's clinic...", "");

  try {
    const data = await postToBackend({
      action: "greet",
      specialty: rep.specialty,
      persona: activePersona
    });
    history.push({ role: "model", text: data.doctorReply });
    appendBubble("doc", activePersona.name, data.doctorReply);
    isBusy = false;
    $("mic-btn").disabled = false;
    await playDoctorVoice(data.audioBase64, data.audioMimeType);
  } catch (err) {
    isBusy = false;
    $("mic-btn").disabled = false;
    showError("call-error", "Connection error: " + err.message);
    setBadge("Ready — Tap mic to start speaking", "");
  }
});

// ============================================================================
// 4. REAL MICROPHONE VOICE RECORDING (ANDROID WEBM + IPHONE MP4)
// ============================================================================
function getSupportedAudioMime() {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus"
  ];
  if (typeof MediaRecorder === "undefined") return "";
  for (const c of candidates) {
    if (!MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(c)) return c;
  }
  return "";
}

$("mic-btn").addEventListener("click", async () => {
  if (isBusy) return;
  showError("call-error", "");

  // Stop doctor voice immediately if rep interrupts / starts talking
  const audioEl = $("doctor-audio");
  audioEl.pause();

  if (!isRecording) {
    await startVoiceRecording();
  } else {
    unlockMobileAudio();
    stopVoiceRecordingAndSend();
  }
});

async function startVoiceRecording() {
  try {
    if (!mediaStream || !mediaStream.active) {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    const mime = getSupportedAudioMime();
    const options = mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 };
    mediaRecorder = new MediaRecorder(mediaStream, options);
    audioChunks = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) audioChunks.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      stopVolumeMeter();
      const actualMime = (mediaRecorder.mimeType || mime || "audio/webm").split(";")[0];
      const blob = new Blob(audioChunks, { type: actualMime });
      if (blob.size < 400) {
        setBadge("Recording was too short — tap and speak clearly", "");
        return;
      }
      const b64 = await blobToBase64(blob);
      lastAudioBase64 = b64;
      lastAudioMimeType = actualMime;
      await sendTurnToDoctor(b64, actualMime, "");
    };

    mediaRecorder.start(250);
    isRecording = true;
    $("mic-btn").classList.add("recording");
    $("mic-btn").textContent = "⏹️ Done Speaking — Send to Doctor";
    setBadge("🔴 Listening to your voice...", "recording");
    startVolumeMeter(mediaStream);
  } catch (err) {
    showError("call-error", "Microphone permission denied or unavailable. Please allow microphone access in your browser settings.");
  }
}

function stopVoiceRecordingAndSend() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    isRecording = false;
    $("mic-btn").classList.remove("recording");
    $("mic-btn").textContent = "🎙️ Tap to Speak to Doctor";
    mediaRecorder.stop();
  }
}

function startVolumeMeter(stream) {
  $("vol-bar-wrap").classList.remove("hidden");
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    const source = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const dataArr = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!isRecording) return;
      analyser.getByteFrequencyData(dataArr);
      let sum = 0;
      for (let i = 0; i < dataArr.length; i++) sum += dataArr[i];
      const avg = sum / dataArr.length;
      const pct = Math.min(100, Math.max(6, Math.round((avg / 90) * 100)));
      $("vol-bar").style.width = pct + "%";
      volRaf = requestAnimationFrame(tick);
    };
    tick();
  } catch (e) {
    // Visualizer optional
  }
}

function stopVolumeMeter() {
  $("vol-bar-wrap").classList.add("hidden");
  if (volRaf) cancelAnimationFrame(volRaf);
}

// Keyboard fallback for silent testing
$("text-fallback-toggle").addEventListener("click", () => {
  $("text-fallback-row").classList.toggle("hidden");
});

$("send-text-btn").addEventListener("click", async () => {
  if (isBusy || isRecording) return;
  const txt = $("manual-text").value.trim();
  if (!txt) return;
  $("manual-text").value = "";
  unlockMobileAudio();
  await sendTurnToDoctor("", "", txt);
});

// ============================================================================
// 5. SEND TURN TO GEMINI DOCTOR & PLAY VOICE REPLY
// ============================================================================
async function sendTurnToDoctor(audioBase64, audioMimeType, manualText) {
  isBusy = true;
  $("mic-btn").disabled = true;
  setBadge("🧠 Doctor is analyzing & responding...", "");

  try {
    const data = await postToBackend({
      action: "turn",
      specialty: rep.specialty,
      persona: activePersona,
      history: history,
      audioBase64: audioBase64,
      audioMimeType: audioMimeType,
      manualText: manualText
    });

    const repText = data.repTranscript || manualText || "(Voice turn)";
    if (data.vocalNote) vocalNotes.push(data.vocalNote);

    history.push({ role: "user", text: repText });
    history.push({ role: "model", text: data.doctorReply });

    appendBubble("mr", rep.name, repText);
    appendBubble("doc", activePersona.name, data.doctorReply);

    const userTurns = history.filter(h => h.role === "user").length;
    $("turn-counter").textContent = `${userTurns} ${userTurns === 1 ? "turn" : "turns"}`;

    isBusy = false;
    $("mic-btn").disabled = false;

    if (data.audioBase64) {
      await playDoctorVoice(data.audioBase64, data.audioMimeType);
    } else {
      setBadge("🎙️ Your turn — Tap green button to reply", "");
    }
  } catch (err) {
    isBusy = false;
    $("mic-btn").disabled = false;
    showError("call-error", "Turn failed: " + err.message);
    setBadge("Tap green button to try speaking again", "");
  }
}

// ============================================================================
// 6. END CALL, FULL KNOWLEDGE + TONE SCORING & GOOGLE SHEET LOGGING
// ============================================================================
$("end-btn").addEventListener("click", async () => {
  if (isBusy) return;
  if (isRecording && mediaRecorder && mediaRecorder.state !== "inactive") {
    isRecording = false;
    mediaRecorder.onstop = null;
    mediaRecorder.stop();
    stopVolumeMeter();
  }
  $("doctor-audio").pause();
  clearInterval(timerInterval);

  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }

  const durationMin = Number(((Date.now() - callStartMs) / 60000).toFixed(2));
  isBusy = true;
  $("mic-btn").disabled = true;
  $("end-btn").disabled = true;
  setBadge("📊 Evaluating scientific accuracy, priority & vocal tone...", "");

  try {
    const data = await postToBackend({
      action: "score",
      name: rep.name,
      email: rep.email,
      specialty: rep.specialty,
      persona: activePersona,
      durationMin: durationMin,
      history: history,
      vocalNotes: vocalNotes,
      lastAudioBase64: lastAudioBase64,
      lastAudioMimeType: lastAudioMimeType
    });

    const s = data.score;
    $("total-score").textContent = s.totalScore;
    $("duration-display").textContent = `Call Duration: ${durationMin} min • ${activePersona.name} (${rep.specialty})`;

    if (data.logged) {
      $("save-status").style.color = "#4ade80";
      $("save-status").textContent = "✅ Logged to Google Sheet & Rep Dashboard";
    } else {
      $("save-status").style.color = "#facc15";
      $("save-status").textContent = "⚠️ Scored, but Sheet write returned: " + (data.logError || "check permissions");
    }

    $("params-breakdown").innerHTML = `
      <div class="row"><span>1. Detailing Priority &amp; Flow</span><strong>${s.pPriority} / 20</strong></div>
      <div class="row"><span>2. Brochure Studies &amp; Numbers</span><strong>${s.pBrochure} / 30</strong></div>
      <div class="row"><span>3. Objection Handling &amp; Science</span><strong>${s.pObjection} / 20</strong></div>
      <div class="row"><span>4. Vocal Tone &amp; Enthusiasm</span><strong>${s.pTone} / 15</strong></div>
      <div class="row"><span>5. Closing &amp; Rx Commitment</span><strong>${s.pClosing} / 15</strong></div>
    `;

    $("accuracy-box").textContent =
      `1. Cobalo Nerv:\n${s.accCobalo}\n\n` +
      `2. Goutifade:\n${s.accGoutifade}\n\n` +
      `3. Neuroglopentin:\n${s.accNeuroglopentin}`;

    $("vocal-box").textContent = s.vocalSummary || "Evaluated from call audio turns.";
    $("feedback-box").textContent = s.feedback || "";

    showScreen("score-screen");
  } catch (err) {
    showError("call-error", "Scoring error: " + err.message);
    setBadge("Tap 'End & Score Call' again to retry", "");
  } finally {
    isBusy = false;
    $("mic-btn").disabled = false;
    $("end-btn").disabled = false;
  }
});

$("restart-btn").addEventListener("click", () => {
  showScreen("setup-screen");
  checkBackendHealth();
});

// ============================================================================
// 7. NETWORK & UI HELPERS (CORS-SAFE TEXT/PLAIN POST WITH RETRY)
// ============================================================================
async function postToBackend(payload) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(BACKEND_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      const raw = await res.text();
      if (raw.trim().startsWith("<")) {
        throw new Error("Apps Script returned an HTML login page. In Apps Script -> Deploy -> Manage deployments, set 'Who has access' to 'Anyone'.");
      }
      const data = JSON.parse(raw);
      if (!data.ok) throw new Error(data.error || "Server error");
      return data;
    } catch (err) {
      lastError = err;
      if (attempt === 0) await new Promise(r => setTimeout(r, 1200));
    }
  }
  throw lastError;
}

function appendBubble(type, sender, text) {
  const log = $("chat-log");
  const div = document.createElement("div");
  div.className = `bubble ${type}`;
  div.setAttribute("dir", "auto");

  const s = document.createElement("span");
  s.className = "sender";
  s.textContent = sender;

  const body = document.createElement("div");
  body.textContent = text;

  div.appendChild(s);
  div.appendChild(body);
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function setBadge(text, cls) {
  const b = $("status-badge");
  b.textContent = text;
  b.className = "badge" + (cls ? " " + cls : "");
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = String(reader.result || "");
      resolve(str.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
