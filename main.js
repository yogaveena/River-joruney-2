/**
 * js/main.js
 * UI controller, save progression, input handling (keyboard + touch joystick), and main loop.
 */
(function (global) {
  "use strict";

  const SAVE_KEY = "g0133_river_journey_save_v1";
  const LEVELS = global.RiverLevels.LEVELS;
  const audio = global.RiverAudio;

  // DOM Elements
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudLevelText = document.getElementById("hud-level-text");
  const hudLivesIcons = document.getElementById("hud-lives-icons");
  const hudScoreText = document.getElementById("hud-score-text");
  const hudTimerText = document.getElementById("hud-timer-text");
  const hudObjectiveText = document.getElementById("hud-objective-text");

  const riverProgress = document.getElementById("river-progress");
  const progressFill = document.getElementById("progress-fill");
  const progressBoatMarker = document.getElementById("progress-boat-marker");
  const toastBanner = document.getElementById("toast-banner");

  const touchControls = document.getElementById("touch-controls");
  const joystickZone = document.getElementById("joystick-zone");
  const joystickKnob = document.getElementById("joystick-knob");
  const btnTouchBoost = document.getElementById("btn-touch-boost");
  const boostCooldownOverlay = document.getElementById("boost-cooldown-overlay");
  const btnTouchToggle = document.getElementById("btn-touch-toggle");

  const screens = {
    menu: document.getElementById("screen-menu"),
    howto: document.getElementById("screen-howto"),
    levels: document.getElementById("screen-levels"),
    pause: document.getElementById("screen-pause"),
    win: document.getElementById("screen-win"),
    gameover: document.getElementById("screen-gameover"),
    campaignWin: document.getElementById("screen-campaign-win")
  };

  // Persistence
  let saveData = loadSave();
  let currentLevelIndex = 0;
  let currentScreen = "menu";
  let toastTimeout = null;
  let forceTouchControls = isTouchDevice();

  // Renderer & Engine
  const renderer = new global.RiverRenderer();
  const engine = new global.RiverGameEngine(renderer, audio, {
    onHudUpdate: updateHud,
    onToast: showToast,
    onLevelWin: handleLevelWin,
    onGameOver: handleGameOver
  });

  // Keyboard & Touch Input State
  const keys = Object.create(null);
  const joyState = { active: false, pointerId: null, ix: 0, iy: 0, originX: 0, originY: 0 };

  function isTouchDevice() {
    return "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.matchMedia("(pointer: coarse)").matches;
  }

  function defaultSave() {
    return {
      unlockedLevel: 1,
      bestScores: {},
      stars: {},
      muted: false
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(LEVELS.length, parsed.unlockedLevel || 1)),
        bestScores: parsed.bestScores || {},
        stars: parsed.stars || {},
        muted: Boolean(parsed.muted)
      };
    } catch (_e) {
      return defaultSave();
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch (_e) {
      // Ignore storage quota / private mode issues
    }
  }

  function formatTime(sec) {
    const total = Math.max(0, Math.floor(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // ==================== SCREEN NAVIGATION ====================
  function showScreen(name) {
    currentScreen = name;
    for (const key of Object.keys(screens)) {
      screens[key].classList.toggle("hidden", key !== name);
    }

    const playingOrPaused = name === "playing" || name === "pause";
    hud.classList.toggle("hidden", !playingOrPaused);
    riverProgress.classList.toggle("hidden", !playingOrPaused);
    updateTouchControlsVisibility();

    if (name === "menu") {
      refreshMenuStats();
      engine.setupMenuBackdrop(LEVELS[0]);
    } else if (name === "levels") {
      renderLevelSelectGrid();
    }
  }

  function updateTouchControlsVisibility() {
    const visible = currentScreen === "playing" && forceTouchControls;
    touchControls.classList.toggle("hidden", !visible);
    btnTouchToggle.classList.toggle("active-toggle", forceTouchControls);
  }

  function refreshMenuStats() {
    const totalStars = LEVELS.reduce((acc, lvl) => acc + (saveData.stars[lvl.id] || 0), 0);
    const totalScore = LEVELS.reduce((acc, lvl) => acc + (saveData.bestScores[lvl.id] || 0), 0);
    document.getElementById("menu-total-stars").textContent = `${totalStars} / ${LEVELS.length * 3}`;
    document.getElementById("menu-total-score").textContent = totalScore.toLocaleString();
    document.getElementById("menu-unlocked-count").textContent = `${saveData.unlockedLevel} / ${LEVELS.length}`;

    const playBtn = document.getElementById("btn-play-continue");
    playBtn.textContent =
      saveData.unlockedLevel > 1
        ? `⛵ Continue (Level ${saveData.unlockedLevel})`
        : "⛵ Start Adventure";
  }

  function renderLevelSelectGrid() {
    const grid = document.getElementById("levels-grid");
    grid.innerHTML = "";

    LEVELS.forEach((lvl, idx) => {
      const unlocked = lvl.id <= saveData.unlockedLevel;
      const best = saveData.bestScores[lvl.id] || 0;
      const starsCount = saveData.stars[lvl.id] || 0;
      const starsStr = "⭐".repeat(starsCount) + "☆".repeat(3 - starsCount);

      const card = document.createElement("div");
      card.className = `level-card${unlocked ? "" : " locked"}`;
      card.innerHTML = `
        <div>
          <div class="level-card-top">
            <span class="level-num-badge">LEVEL ${lvl.id}</span>
            <span class="level-stars">${unlocked ? starsStr : "🔒"}</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${lvl.description}</p>
        </div>
        <div>
          <div class="level-card-meta">
            <span>Best: ${best}</span>
            <span>Par: ${formatTime(lvl.parTime)}</span>
          </div>
          <button class="btn btn-small ${unlocked ? "btn-primary" : "btn-wood"}" style="width:100%;margin-top:8px;" ${unlocked ? "" : "disabled"}>
            ${unlocked ? "⛵ Play River" : "🔒 Locked"}
          </button>
        </div>
      `;

      const btn = card.querySelector("button");
      if (unlocked) {
        btn.addEventListener("click", () => {
          audio.click();
          startLevel(idx);
        });
      }
      grid.appendChild(card);
    });
  }

  // ==================== GAME FLOW ====================
  function blurActiveButton() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  function startLevel(index) {
    blurActiveButton();
    currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = LEVELS[currentLevelIndex];
    audio.startAmbience();
    resetInputs();
    engine.loadLevel(lvl);
    showScreen("playing");
    updateHud();
    if (lvl.hint) {
      showToast(lvl.hint, 4200);
    }
  }

  function pauseGame() {
    if (currentScreen !== "playing") return;
    engine.state.mode = "paused";
    document.getElementById("pause-level-name").textContent =
      `Level ${engine.state.level.id}: ${engine.state.level.name}`;
    showScreen("pause");
  }

  function resumeGame() {
    if (currentScreen !== "pause") return;
    blurActiveButton();
    engine.state.mode = "playing";
    showScreen("playing");
  }

  function handleLevelWin(summary) {
    // Save progress & unlock next level
    const lvlId = summary.levelId;
    saveData.bestScores[lvlId] = Math.max(saveData.bestScores[lvlId] || 0, summary.score);
    saveData.stars[lvlId] = Math.max(saveData.stars[lvlId] || 0, summary.stars);
    if (lvlId >= saveData.unlockedLevel && lvlId < LEVELS.length) {
      saveData.unlockedLevel = lvlId + 1;
    }
    persistSave();

    document.getElementById("win-stars").textContent = "⭐".repeat(summary.stars) + "☆".repeat(3 - summary.stars);
    document.getElementById("win-title").textContent =
      lvlId === LEVELS.length ? "Grand Harbor Conquered!" : "Harbor Reached!";
    document.getElementById("win-subtitle").textContent = `${summary.levelName} Cleared`;
    document.getElementById("win-score").textContent = summary.score.toLocaleString();
    document.getElementById("win-time").textContent = formatTime(summary.elapsed);
    document.getElementById("win-coins").textContent = `${summary.coins} / ${summary.totalCoins}`;
    document.getElementById("win-secrets").textContent = `${summary.treasures} / ${summary.totalTreasures}`;

    const nextBtn = document.getElementById("btn-next-level");
    nextBtn.textContent = lvlId < LEVELS.length ? "⛵ Next River →" : "👑 Claim Victory Trophy";

    showScreen("win");
  }

  function handleGameOver(summary) {
    document.getElementById("gameover-reason").textContent = summary.reason || "Your boat took too much damage.";
    document.getElementById("gameover-score").textContent = summary.score.toLocaleString();
    document.getElementById("gameover-distance").textContent = `${summary.progressPct}%`;
    showScreen("gameover");
  }

  function showCampaignVictory() {
    const totalStars = LEVELS.reduce((acc, lvl) => acc + (saveData.stars[lvl.id] || 0), 0);
    const totalScore = LEVELS.reduce((acc, lvl) => acc + (saveData.bestScores[lvl.id] || 0), 0);
    document.getElementById("campaign-score").textContent = totalScore.toLocaleString();
    document.getElementById("campaign-stars").textContent = `${totalStars} / ${LEVELS.length * 3}`;
    showScreen("campaignWin");
  }

  // ==================== HUD & TOAST ====================
  function updateHud() {
    const s = engine.state;
    if (!s.level) return;

    hudLevelText.textContent = `${s.level.id}/${LEVELS.length} ${s.level.name}`;
    hudScoreText.textContent = s.score.toLocaleString();
    hudTimerText.textContent = formatTime(s.elapsed);

    const fullHearts = "❤️".repeat(s.lives);
    const emptyHearts = "🖤".repeat(Math.max(0, s.maxLives - s.lives));
    hudLivesIcons.textContent = fullHearts + emptyHearts;

    // Objective pill
    const req = s.level.requiredObjectives || {};
    if ((req.beacons || 0) > 0) {
      const done = s.beacons.filter((b) => b.collected).length;
      hudObjectiveText.textContent = done >= req.beacons ? "Dock Unlocked!" : `Beacons ${done}/${req.beacons}`;
    } else if (req.requireCrown) {
      const hasCrown = s.treasures.some((t) => t.isCrown && t.collected);
      hudObjectiveText.textContent = hasCrown ? "Dock Unlocked!" : "Crown 0/1";
    } else if ((req.treasures || 0) > 0) {
      const done = s.treasures.filter((t) => t.collected).length;
      hudObjectiveText.textContent = done >= req.treasures ? "Dock Unlocked!" : `Treasures ${done}/${req.treasures}`;
    } else {
      hudObjectiveText.textContent = "Reach Dock";
    }

    // River progress bar
    const startY = s.level.height - 140;
    const endY = s.level.dock.y;
    const pct = Math.max(0, Math.min(100, ((startY - s.boat.y) / Math.max(1, startY - endY)) * 100));
    progressFill.style.height = `${pct.toFixed(1)}%`;
    progressBoatMarker.style.bottom = `${pct.toFixed(1)}%`;

    // Boost cooldown overlay on touch button
    const cdRatio = s.boat.boostCooldownTimer / s.boat.boostMaxCooldown;
    boostCooldownOverlay.style.height = `${Math.max(0, Math.min(100, cdRatio * 100)).toFixed(0)}%`;
  }

  function showToast(msg, duration = 2600) {
    toastBanner.textContent = msg;
    toastBanner.classList.remove("hidden");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastBanner.classList.add("hidden");
    }, duration);
  }

  function updateSoundButtons() {
    const muted = audio.muted;
    document.getElementById("btn-sound-hud").textContent = muted ? "🔇" : "🔊";
    document.getElementById("btn-sound-menu").textContent = muted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
  }

  // ==================== INPUT HANDLING ====================
  function resetInputs() {
    for (const k of Object.keys(keys)) keys[k] = false;
    joyState.active = false;
    joyState.pointerId = null;
    joyState.ix = 0;
    joyState.iy = 0;
    joystickKnob.style.transform = "translate(0px, 0px)";
    engine.setInput(0, 0);
  }

  function syncSteeringInput() {
    let kx = 0;
    let ky = 0;
    if (keys.ArrowLeft || keys.KeyA) kx -= 1;
    if (keys.ArrowRight || keys.KeyD) kx += 1;
    if (keys.ArrowUp || keys.KeyW) ky -= 1;
    if (keys.ArrowDown || keys.KeyS) ky += 1;

    if (kx !== 0 && ky !== 0) {
      const inv = 1 / Math.SQRT2;
      kx *= inv;
      ky *= inv;
    }

    // Combine keyboard with analog virtual joystick
    const ix = Math.abs(joyState.ix) > 0.05 ? joyState.ix : kx;
    const iy = Math.abs(joyState.iy) > 0.05 ? joyState.iy : ky;
    engine.setInput(ix, iy);
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      if (currentScreen === "playing") e.preventDefault();
    }
    keys[e.code] = true;

    if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      if (currentScreen === "playing") engine.triggerBoost();
    } else if (e.code === "KeyP" || e.code === "Escape") {
      if (currentScreen === "playing") pauseGame();
      else if (currentScreen === "pause") resumeGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  window.addEventListener("blur", () => {
    resetInputs();
  });

  // Virtual Touch Joystick (Pointer Events)
  const MAX_JOY_RADIUS = 38;

  function updateJoystickFromPointer(clientX, clientY) {
    const dx = clientX - joyState.originX;
    const dy = clientY - joyState.originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(MAX_JOY_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const knobX = Math.cos(angle) * clamped;
    const knobY = Math.sin(angle) * clamped;

    joystickKnob.style.transform = `translate(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px)`;
    joyState.ix = knobX / MAX_JOY_RADIUS;
    joyState.iy = knobY / MAX_JOY_RADIUS;
  }

  joystickZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.init();
    const rect = joystickZone.querySelector(".joystick-base").getBoundingClientRect();
    joyState.active = true;
    joyState.pointerId = e.pointerId;
    joyState.originX = rect.left + rect.width * 0.5;
    joyState.originY = rect.top + rect.height * 0.5;
    joystickZone.setPointerCapture(e.pointerId);
    updateJoystickFromPointer(e.clientX, e.clientY);
  });

  joystickZone.addEventListener("pointermove", (e) => {
    if (!joyState.active || e.pointerId !== joyState.pointerId) return;
    e.preventDefault();
    updateJoystickFromPointer(e.clientX, e.clientY);
  });

  function endJoystick(e) {
    if (!joyState.active || e.pointerId !== joyState.pointerId) return;
    joyState.active = false;
    joyState.pointerId = null;
    joyState.ix = 0;
    joyState.iy = 0;
    joystickKnob.style.transform = "translate(0px, 0px)";
  }

  joystickZone.addEventListener("pointerup", endJoystick);
  joystickZone.addEventListener("pointercancel", endJoystick);

  btnTouchBoost.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.init();
    engine.triggerBoost();
  });

  // ==================== BUTTON WIRING ====================
  document.getElementById("btn-play-continue").addEventListener("click", () => {
    audio.click();
    startLevel(saveData.unlockedLevel - 1);
  });

  document.getElementById("btn-open-levels").addEventListener("click", () => {
    audio.click();
    showScreen("levels");
  });

  document.getElementById("btn-open-howto").addEventListener("click", () => {
    audio.click();
    showScreen("howto");
  });

  document.getElementById("btn-howto-back").addEventListener("click", () => {
    audio.click();
    showScreen("menu");
  });

  document.getElementById("btn-levels-back").addEventListener("click", () => {
    audio.click();
    showScreen("menu");
  });

  document.getElementById("btn-pause").addEventListener("click", () => {
    audio.click();
    pauseGame();
  });

  document.getElementById("btn-resume").addEventListener("click", () => {
    audio.click();
    resumeGame();
  });

  document.getElementById("btn-pause-restart").addEventListener("click", () => {
    audio.click();
    startLevel(currentLevelIndex);
  });

  document.getElementById("btn-pause-levels").addEventListener("click", () => {
    audio.click();
    showScreen("levels");
  });

  document.getElementById("btn-pause-menu").addEventListener("click", () => {
    audio.click();
    showScreen("menu");
  });

  document.getElementById("btn-next-level").addEventListener("click", () => {
    audio.click();
    if (currentLevelIndex + 1 < LEVELS.length) {
      startLevel(currentLevelIndex + 1);
    } else {
      showCampaignVictory();
    }
  });

  document.getElementById("btn-win-replay").addEventListener("click", () => {
    audio.click();
    startLevel(currentLevelIndex);
  });

  document.getElementById("btn-win-levels").addEventListener("click", () => {
    audio.click();
    showScreen("levels");
  });

  document.getElementById("btn-retry").addEventListener("click", () => {
    audio.click();
    startLevel(currentLevelIndex);
  });

  document.getElementById("btn-gameover-levels").addEventListener("click", () => {
    audio.click();
    showScreen("levels");
  });

  document.getElementById("btn-gameover-menu").addEventListener("click", () => {
    audio.click();
    showScreen("menu");
  });

  document.getElementById("btn-campaign-levels").addEventListener("click", () => {
    audio.click();
    showScreen("levels");
  });

  document.getElementById("btn-campaign-menu").addEventListener("click", () => {
    audio.click();
    showScreen("menu");
  });

  function toggleSoundHandler() {
    blurActiveButton();
    audio.toggleMute();
    saveData.muted = audio.muted;
    persistSave();
    updateSoundButtons();
    audio.click();
  }

  document.getElementById("btn-sound-hud").addEventListener("click", toggleSoundHandler);
  document.getElementById("btn-sound-menu").addEventListener("click", toggleSoundHandler);

  btnTouchToggle.addEventListener("click", () => {
    blurActiveButton();
    audio.click();
    forceTouchControls = !forceTouchControls;
    updateTouchControlsVisibility();
  });

  document.getElementById("btn-reset-save").addEventListener("click", () => {
    audio.click();
    if (window.confirm("Reset all unlocked levels, scores, and stars?")) {
      saveData = defaultSave();
      saveData.muted = audio.muted;
      persistSave();
      refreshMenuStats();
      showToast("Progress reset to Level 1");
    }
  });

  // ==================== RESPONSIVE CANVAS & MAIN LOOP ====================
  let cssWidth = window.innerWidth;
  let cssHeight = window.innerHeight;

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    cssWidth = Math.max(320, rect.width);
    cssHeight = Math.max(320, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resizeCanvas);

  let lastTs = performance.now();
  let hudTickAccum = 0;

  function gameLoop(ts) {
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;

    if (currentScreen === "playing") {
      syncSteeringInput();
    }

    engine.update(dt, cssWidth, cssHeight);
    renderer.render(ctx, engine.state, cssWidth, cssHeight);

    if (currentScreen === "playing") {
      hudTickAccum += dt;
      if (hudTickAccum >= 0.1) {
        hudTickAccum = 0;
        updateHud();
      }
    }

    requestAnimationFrame(gameLoop);
  }

  // Boot
  audio.setMuted(saveData.muted);
  updateSoundButtons();
  resizeCanvas();
  showScreen("menu");
  requestAnimationFrame(gameLoop);
})(window);
