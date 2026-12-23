<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>GNP Field Call Simulator</title>
  <link rel="manifest" href="manifest.json" />
  <meta name="theme-color" content="#0284c7" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="app">
    <header>
      <div class="brand-pill">GLOBAL NAPI PHARMACEUTICALS</div>
      <h1>Field Call Voice Simulator</h1>
      <p class="sub">Priority: 1. Cobalo Nerv • 2. Goutifade • 3. Neuroglopentin</p>
    </header>

    <!-- SCREEN 1: SETUP -->
    <section id="setup-screen" class="card">
      <div id="server-status" class="status-pill checking">🔌 Checking AI Server Connection...</div>

      <label for="rep-name">Medical Rep Full Name</label>
      <input id="rep-name" type="text" placeholder="e.g., Ahmed Mohamed Hassan" autocomplete="name" />

      <label for="rep-email">Global Napi Email</label>
      <input id="rep-email" type="email" placeholder="name@globalnapi.com" autocomplete="email" />

      <label for="specialty">Doctor Specialty</label>
      <select id="specialty">
        <option value="Orthopedic">Orthopedic (Ortho — Male Doctors)</option>
        <option value="Diabetes / Endocrine">Diabetes / Endocrine (Male &amp; Female)</option>
        <option value="Internal Medicine">Internal Medicine — I.M. (Male &amp; Female)</option>
        <option value="General Practitioner">General Practitioner — G.P. (Male &amp; Female)</option>
      </select>

      <div id="persona-preview" class="persona-preview"></div>

      <button id="start-btn" class="btn primary">🎙️ Enter Clinic &amp; Start Call</button>
      <div id="setup-error" class="error-box hidden"></div>
    </section>

    <!-- SCREEN 2: LIVE VOICE CALL -->
    <section id="call-screen" class="card hidden">
      <div class="doc-bar">
        <div class="doc-info">
          <div id="doc-avatar" class="avatar">👨‍⚕️</div>
          <div>
            <div id="doc-name" class="doc-name">Dr. Name</div>
            <div id="doc-meta" class="doc-meta">Specialty</div>
          </div>
        </div>
        <div class="timer-wrap">
          <div id="call-timer" class="timer">00:00</div>
          <div id="turn-counter" class="turn-count">0 turns</div>
        </div>
      </div>

      <div id="status-badge" class="badge">Connecting to clinic...</div>

      <div id="chat-log" class="chat-log"></div>

      <div id="vol-bar-wrap" class="vol-wrap hidden">
        <div class="vol-label">🔴 Recording your voice — tap button below when finished</div>
        <div class="vol-track"><div id="vol-bar" class="vol-fill"></div></div>
      </div>

      <div class="controls">
        <button id="mic-btn" class="btn mic-btn">🎙️ Tap to Speak to Doctor</button>

        <div class="secondary-row">
          <button id="replay-btn" class="btn secondary" disabled>🔊 Replay Voice</button>
          <button id="end-btn" class="btn danger">🏁 End &amp; Score Call</button>
        </div>

        <button id="text-fallback-toggle" class="link-btn" type="button">Keyboard fallback (if testing without mic)</button>
        <div id="text-fallback-row" class="text-fallback hidden">
          <input id="manual-text" type="text" placeholder="Type reply in Arabic / English..." dir="auto" />
          <button id="send-text-btn" class="btn secondary small">Send</button>
        </div>
      </div>

      <div id="call-error" class="error-box hidden"></div>
    </section>

    <!-- SCREEN 3: SCORECARD -->
    <section id="score-screen" class="card hidden">
      <div class="score-hero">
        <span id="total-score">--</span><small>/100</small>
      </div>
      <div id="duration-display" class="duration-tag"></div>
      <div id="save-status" class="save-status">Saving to Google Sheet...</div>

      <h3 class="sec-title">Parameter Breakdown</h3>
      <div id="params-breakdown" class="breakdown"></div>

      <h3 class="sec-title">Product Detailing Accuracy</h3>
      <div id="accuracy-box" class="box"></div>

      <h3 class="sec-title">Vocal Tone &amp; Enthusiasm Analysis</h3>
      <div id="vocal-box" class="box"></div>

      <h3 class="sec-title">Manager Coaching Feedback</h3>
      <div id="feedback-box" class="box"></div>

      <button id="restart-btn" class="btn primary">🔄 Start Another Call</button>
    </section>
  </div>

  <audio id="doctor-audio" playsinline preload="auto"></audio>
  <script src="app.js"></script>
</body>
</html>
