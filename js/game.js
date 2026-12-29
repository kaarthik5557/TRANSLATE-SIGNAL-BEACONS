import { CANVAS_HEIGHT, CANVAS_WIDTH, GAME_STATE, ROOM_BOUNDS, SIGNAL_TYPES, clampToRoom } from "./constants.js";
import { Beacon, InterferenceZone, MovingBlocker, SignalPulse } from "./entities.js";
import { LEVELS } from "./levels.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const hudLevel = document.getElementById("hud-level");
const hudScore = document.getElementById("hud-score");
const hudTime = document.getElementById("hud-time");
const hudPulses = document.getElementById("hud-pulses");
const hudEnergy = document.getElementById("hud-energy");
const hudStability = document.getElementById("hud-stability");
const hudBeacons = document.getElementById("hud-beacons");
const hudDelivered = document.getElementById("hud-delivered");
const selectedBeaconEl = document.getElementById("selected-beacon");
const statusText = document.getElementById("status-text");

const overlay = document.getElementById("overlay");
const overlayKicker = document.getElementById("overlay-kicker");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const overlayMetrics = document.getElementById("overlay-metrics");
const overlayBtn = document.getElementById("overlay-btn");
const overlayReplayBtn = document.getElementById("overlay-replay-btn");
const overlayTitleBtn = document.getElementById("overlay-title-btn");

const titleScreen = document.getElementById("title-screen");
const btnPlay = document.getElementById("btn-play");
const btnControls = document.getElementById("btn-controls");
const btnLevels = document.getElementById("btn-levels");
const controlsPanel = document.getElementById("controls-panel");
const levelsPanel = document.getElementById("levels-panel");
const btnLevel1 = document.getElementById("btn-level-1");
const btnLevel2 = document.getElementById("btn-level-2");
const level2Badge = document.getElementById("level-2-badge");
const btnEmit = document.getElementById("btn-emit");
const btnClear = document.getElementById("btn-clear");
const btnPause = document.getElementById("btn-pause");
const btnRestart = document.getElementById("btn-restart");
const btnReplayTutorial = document.getElementById("btn-replay-tutorial");

let state = GAME_STATE.TITLE;
let level1Completed = localStorage.getItem("tsb_level1_done") === "true";
let level = LEVELS[0];
let beacons = [];
let beaconMap = new Map();
let interferenceZones = [];
let movingBlockers = [];
let pulses = [];

let score = 0;
let timeLeft = 0;
let pulsesLeft = 0;
let energy = 0;
let stability = 0;
let delivered = 0;
let lastFrameTime = 0;
let visualTime = 0;
let tutorialStep = -1; // -1 = inactive, 0..3 = active steps in Level 1

const TUTORIAL_STEPS = [
  { targetId: "SRC", text: "Tutorial (1/4): Click SRC (or use Arrows) to inspect its α signal." },
  { targetId: "CNV-B", text: "Tutorial (2/4): Select CNV-B to prepare the final conversion." },
  { targetId: "CNV-B", text: "Tutorial (3/4): Tune CNV-B to β→γ (click CNV-B or press E/4)." },
  { targetId: "SRC", text: "Tutorial (4/4): Press Space or click SRC/Emit to send γ to TGT!" },
];

function updateLevelLockUI() {
  if (level1Completed) {
    btnLevel2.disabled = false;
    btnLevel2.classList.remove("locked");
    btnLevel2.classList.add("unlocked");
    level2Badge.textContent = "AVAILABLE";
    level2Badge.className = "level-badge available";
  } else {
    btnLevel2.disabled = true;
    btnLevel2.classList.add("locked");
    btnLevel2.classList.remove("unlocked");
    level2Badge.textContent = "🔒 LOCKED";
    level2Badge.className = "level-badge locked-badge";
  }
}

function showTitleScreen() {
  state = GAME_STATE.TITLE;
  hideOverlay();
  updateLevelLockUI();
  controlsPanel.classList.add("hidden");
  levelsPanel.classList.add("hidden");
  titleScreen.classList.remove("hidden");
  setStatus("Select Play or Level 1 to begin.");
}

function startGame(levelIndex = 0) {
  titleScreen.classList.add("hidden");
  initLevel(levelIndex);
}

function initLevel(levelIndex = 0) {
  level = LEVELS[levelIndex] || LEVELS[0];
  beacons = level.beacons.map((b) => {
    const pos = clampToRoom(b.x, b.y, 34);
    return new Beacon({ ...b, x: pos.x, y: pos.y });
  });
  beaconMap = new Map(beacons.map((b) => [b.id, b]));
  interferenceZones = level.interferenceZones.map((z) => {
    const pos = clampToRoom(z.x, z.y, z.radius + 8);
    return new InterferenceZone({ ...z, x: pos.x, y: pos.y });
  });
  movingBlockers = level.movingBlockers.map((m) => {
    const pos = clampToRoom(m.x, m.y, Math.max(m.width, m.height) / 2 + 8);
    return new MovingBlocker({ ...m, x: pos.x, y: pos.y });
  });
  pulses = [];

  score = 0;
  timeLeft = level.timeLimit;
  pulsesLeft = level.maxPulses;
  energy = level.maxEnergy ?? 12;
  stability = level.maxStability;
  delivered = 0;
  state = GAME_STATE.PLAYING;

  hideOverlay();
  if (level.id === 1 && tutorialStep !== -2) {
    tutorialStep = 0;
    setSelectedBeacon(null);
    setStatus(TUTORIAL_STEPS[0].text);
  } else {
    tutorialStep = -1;
    setSelectedBeacon(level.id === 2 ? "RLY" : "CNV-B");
    setStatus(
      level.id === 2
        ? "Level 2: Plan RLY route & conversions (α→β→γ) with 5 Energy. Avoid NOISE/blockers!"
        : "Tune CNV-B to β→γ, then click SRC or press Space to emit."
    );
  }
  updateHud();
}

function setStatus(msg) {
  statusText.textContent = msg;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function validateActiveRoute() {
  const visited = new Set();
  const pathIds = [];
  let current = beaconMap.get("SRC");
  let signal = current ? current.signalType : null;

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    pathIds.push(current.id);

    if (current.type === "target") {
      if (signal === current.accepts) {
        return { valid: true, reason: "Route valid: ready to transmit.", pathIds, finalSignal: signal };
      }
      return {
        valid: false,
        reason: `Route invalid: ${SIGNAL_TYPES[signal].symbol} reaches TGT (needs ${SIGNAL_TYPES[current.accepts].symbol}).`,
        pathIds,
        finalSignal: signal,
      };
    }

    if (current.type === "converter") {
      const res = current.convertSignal(signal);
      if (!res.ok) {
        return { valid: false, reason: `Route blocked: ${res.reason}`, pathIds, finalSignal: signal };
      }
      signal = res.outputType;
    }

    const nextId = current.getActiveNextId();
    current = nextId ? beaconMap.get(nextId) : null;
  }

  return { valid: false, reason: "Route incomplete: does not reach TGT.", pathIds, finalSignal: signal };
}

function countConnectedBeacons() {
  const visited = new Set();
  let current = beaconMap.get("SRC");
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    const nextId = current.getActiveNextId();
    current = nextId ? beaconMap.get(nextId) : null;
  }
  return visited.size;
}

function advanceTutorial(action, beacon) {
  if (tutorialStep < 0 || tutorialStep >= TUTORIAL_STEPS.length) return;
  if (tutorialStep === 0 && action === "select" && beacon?.id === "SRC") {
    tutorialStep = 1;
    setStatus(TUTORIAL_STEPS[1].text);
  } else if (tutorialStep === 1 && action === "select" && beacon?.id === "CNV-B") {
    tutorialStep = 2;
    setStatus(TUTORIAL_STEPS[2].text);
  } else if (
    tutorialStep === 2 &&
    action === "interact" &&
    beacon?.id === "CNV-B" &&
    beacon.getConversionRule().label === "β→γ"
  ) {
    tutorialStep = 3;
    setStatus(TUTORIAL_STEPS[3].text);
  } else if (tutorialStep === 3 && action === "emit") {
    tutorialStep = -1;
    setStatus("Tutorial complete! Deliver 3 γ signals to TGT.");
  }
}

function setSelectedBeacon(beaconOrLabel) {
  let label = "NONE";
  if (typeof beaconOrLabel === "string") {
    label = beaconOrLabel;
    for (const b of beacons) b.selected = b.label === label;
  } else if (beaconOrLabel) {
    label = beaconOrLabel.label;
    for (const b of beacons) b.selected = b.id === beaconOrLabel.id;
  } else {
    for (const b of beacons) b.selected = false;
  }
  selectedBeaconEl.textContent = label;
}

function updateHud() {
  hudLevel.textContent = String(level.id);
  hudScore.textContent = String(score);
  hudTime.textContent = formatTime(timeLeft);
  hudPulses.textContent = String(pulsesLeft);
  hudEnergy.textContent = String(energy);
  hudEnergy.classList.toggle("low", energy > 0 && energy <= 3);
  hudEnergy.classList.toggle("empty", energy <= 0);
  hudStability.textContent = `${stability}/${level.maxStability}`;
  hudBeacons.textContent = `${countConnectedBeacons()}/${beacons.length}`;
  hudDelivered.textContent = `${delivered}/${level.targetDeliveries} γ`;
}

function showOverlay(kicker, title, message, buttonLabel, extraMetrics = null, showReplay = false) {
  overlayKicker.textContent = kicker;
  overlayTitle.textContent = title;
  overlayMessage.textContent = message;
  overlayBtn.textContent = buttonLabel;
  overlayReplayBtn.classList.toggle("hidden", !showReplay);
  overlayMetrics.innerHTML = extraMetrics || `
    <div class="metric-box">Score: <strong>${score}</strong></div>
    <div class="metric-box">Delivered: <strong>${delivered}/${level.targetDeliveries}</strong></div>
    <div class="metric-box">Time Left: <strong>${Math.ceil(timeLeft)}s</strong></div>
    <div class="metric-box">Pulses Left: <strong>${pulsesLeft}</strong></div>
  `;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function emitPulse() {
  if (state !== GAME_STATE.PLAYING) return;
  if (pulsesLeft <= 0) {
    setStatus("No pulses remaining!");
    return;
  }
  const src = beaconMap.get("SRC");
  const nextId = src.getActiveNextId();
  const nextBeacon = beaconMap.get(nextId);
  if (!src || !nextBeacon) return;

  pulsesLeft -= 1;
  src.pulseFlash = 1;
  pulses.push(new SignalPulse(src.signalType, src, nextBeacon, level.pulseSpeed));
  setSelectedBeacon("SRC");
  setStatus(`Emitted ${SIGNAL_TYPES[src.signalType].symbol} pulse from SRC.`);
  advanceTutorial("emit", src);
  updateHud();
}

function damageStability(reason) {
  stability = Math.max(0, stability - 1);
  updateHud();
  if (stability <= 0) {
    state = GAME_STATE.LOST;
    setStatus("Mission failed: STABILITY LOST");
    showOverlay("MISSION FAILED", "STABILITY LOST", reason, "Retry Sector");
  } else {
    setStatus(`${reason} Stability -1.`);
  }
}

function checkWinOrLoss() {
  if (state !== GAME_STATE.PLAYING) return;

  if (delivered >= level.targetDeliveries) {
    score += Math.ceil(timeLeft) * 5;
    const timeTaken = Math.max(0, Math.round(level.timeLimit - timeLeft));
    state = GAME_STATE.WON;
    if (level.id === 1) {
      level1Completed = true;
      localStorage.setItem("tsb_level1_done", "true");
      updateLevelLockUI();
    }
    updateHud();
    setStatus(`Sector ${level.id} cleared in ${timeTaken}s! Level 2 unlocked.`);
    const metricsHtml = `
      <div class="metric-box">Score: <strong>${score}</strong></div>
      <div class="metric-box">Time Taken: <strong>${timeTaken}s</strong></div>
      <div class="metric-box">Delivered: <strong>${delivered}/${level.targetDeliveries}</strong></div>
      <div class="metric-box">Energy Left: <strong>${energy}</strong></div>
    `;
    const nextBtnLabel = level.id === 1 && LEVELS.length > 1 ? "Continue to Level 2" : "Play Again";
    const winMsg =
      level.id === 1
        ? "All required γ signals reached TGT. Level 2 unlocked!"
        : "All required γ signals reached TGT. All sectors cleared!";
    showOverlay(
      "SECTOR CLEARED",
      "TRANSMISSION COMPLETE",
      winMsg,
      nextBtnLabel,
      metricsHtml,
      true
    );
    return;
  }

  if (timeLeft <= 0) {
    state = GAME_STATE.LOST;
    setStatus("Mission failed: TIME EXPIRED");
    showOverlay("MISSION FAILED", "TIME EXPIRED", "The sector timer ran out before delivery.", "Retry Sector");
    return;
  }

  if (pulsesLeft <= 0 && pulses.length === 0) {
    state = GAME_STATE.LOST;
    setStatus("Mission failed: OUT OF PULSES");
    showOverlay("MISSION FAILED", "OUT OF PULSES", "No pulses remain to complete the delivery.", "Retry Sector");
    return;
  }

  if (energy <= 0 && pulses.length === 0 && !validateActiveRoute().valid) {
    state = GAME_STATE.LOST;
    setStatus("Mission failed: OUT OF ENERGY");
    showOverlay("MISSION FAILED", "OUT OF ENERGY", "No energy remains to fix the invalid route.", "Retry Sector");
  }
}

function handlePulseArrival(pulse) {
  const beacon = pulse.toBeacon;
  beacon.pulseFlash = 1;

  if (beacon.type === "relay") {
    const nextBeacon = beaconMap.get(beacon.getActiveNextId());
    if (!nextBeacon || !nextBeacon.active) {
      pulse.stop();
      damageStability(`${beacon.label} has no active route.`);
      return;
    }
    pulses.push(new SignalPulse(pulse.signalType, beacon, nextBeacon, level.pulseSpeed));
    return;
  }

  if (beacon.type === "converter") {
    const result = beacon.convertSignal(pulse.signalType);
    if (!result.ok) {
      pulse.stop();
      damageStability(result.reason);
      return;
    }
    score += 25;
    updateHud();
    const nextBeacon = beaconMap.get(beacon.getActiveNextId());
    if (!nextBeacon || !nextBeacon.active) {
      pulse.stop();
      damageStability(`${beacon.label} has no active route.`);
      return;
    }
    pulses.push(new SignalPulse(result.outputType, beacon, nextBeacon, level.pulseSpeed));
    return;
  }

  if (beacon.type === "target") {
    if (pulse.signalType === beacon.accepts) {
      delivered += 1;
      score += 100;
      setStatus(`Delivered ${SIGNAL_TYPES[pulse.signalType].symbol} to TGT (${delivered}/${level.targetDeliveries}).`);
      updateHud();
    } else {
      damageStability(`TGT rejected ${SIGNAL_TYPES[pulse.signalType].symbol} (needs ${SIGNAL_TYPES[beacon.accepts].symbol}).`);
    }
  }
}

function update(dt) {
  if (state !== GAME_STATE.PLAYING) return;

  timeLeft = Math.max(0, timeLeft - dt);
  for (const b of beacons) b.update(dt);
  for (const z of interferenceZones) z.update(dt);
  for (const m of movingBlockers) m.update(dt);

  const survivingPulses = [];
  for (const p of pulses) {
    const enteredZone = p.update(dt, interferenceZones);
    if (enteredZone) {
      setStatus(`Signal disrupted by ${enteredZone.label} (${Math.round(enteredZone.speedMultiplier * 100)}% speed).`);
    }

    let blocked = false;
    for (const m of movingBlockers) {
      if (m.collidesWithCircle(p.x, p.y, p.radius)) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      damageStability("Pulse hit a moving blocker.");
      continue;
    }

    if (p.progress >= 1) {
      handlePulseArrival(p);
      continue;
    }

    survivingPulses.push(p);
  }
  pulses = survivingPulses;

  updateHud();
  checkWinOrLoss();
}

function drawPaths() {
  const routeStatus = validateActiveRoute();
  const activeColor = routeStatus.valid ? "rgba(16, 185, 129, 0.7)" : "rgba(245, 158, 11, 0.55)";
  const flowColor = routeStatus.valid ? "rgba(167, 243, 208, 0.75)" : "rgba(253, 230, 138, 0.65)";

  for (const b of beacons) {
    for (const nextId of b.next) {
      const target = beaconMap.get(nextId);
      if (!target) continue;
      const isActive = b.getActiveNextId() === nextId;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(target.x, target.y);

      if (isActive) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = activeColor;
        ctx.stroke();

        // Subtle animated flow indicator along active path
        ctx.setLineDash([8, 14]);
        ctx.lineDashOffset = -visualTime * 28;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = flowColor;
        ctx.stroke();
      } else {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(100, 116, 139, 0.22)";
        ctx.setLineDash([6, 6]);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function drawDeviceSlots() {
  for (const b of beacons) {
    if (b.type !== "converter" && b.type !== "relay") continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.roundRect(-34, -34, 68, 68, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawRoomBoundary() {
  const { x, y, width, height } = ROOM_BOUNDS;
  ctx.save();

  // Playable interaction area frame
  ctx.strokeStyle = "rgba(56, 189, 248, 0.32)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.stroke();

  // Corner brackets for visual clarity
  const c = 14;
  ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
  ctx.lineWidth = 2.5;
  const corners = [
    [x, y, 1, 1],
    [x + width, y, -1, 1],
    [x, y + height, 1, -1],
    [x + width, y + height, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * c, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * c);
    ctx.stroke();
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Calm puzzle-room radial backdrop
  const bgGrad = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    60,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_WIDTH * 0.65
  );
  bgGrad.addColorStop(0, "#0b1322");
  bgGrad.addColorStop(1, "#050911");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle telemetry grid clipped to playable room bounds
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ROOM_BOUNDS.x, ROOM_BOUNDS.y, ROOM_BOUNDS.width, ROOM_BOUNDS.height, 12);
  ctx.clip();
  ctx.strokeStyle = "rgba(30, 41, 59, 0.4)";
  ctx.lineWidth = 1;
  for (let gx = ROOM_BOUNDS.x; gx <= ROOM_BOUNDS.x + ROOM_BOUNDS.width; gx += ROOM_BOUNDS.gridSize) {
    ctx.beginPath();
    ctx.moveTo(gx, ROOM_BOUNDS.y);
    ctx.lineTo(gx, ROOM_BOUNDS.y + ROOM_BOUNDS.height);
    ctx.stroke();
  }
  for (let gy = ROOM_BOUNDS.y; gy <= ROOM_BOUNDS.y + ROOM_BOUNDS.height; gy += ROOM_BOUNDS.gridSize) {
    ctx.beginPath();
    ctx.moveTo(ROOM_BOUNDS.x, gy);
    ctx.lineTo(ROOM_BOUNDS.x + ROOM_BOUNDS.width, gy);
    ctx.stroke();
  }
  ctx.restore();

  drawRoomBoundary();

  // Sector label
  ctx.save();
  ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
  ctx.font = "700 12px Segoe UI, sans-serif";
  ctx.fillText(level.name, ROOM_BOUNDS.x, 27);
  ctx.fillStyle = "rgba(100, 116, 139, 0.85)";
  ctx.font = "600 11px Segoe UI, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("PLAYABLE PUZZLE ROOM", ROOM_BOUNDS.x + ROOM_BOUNDS.width, 27);
  ctx.restore();

  drawDeviceSlots();
  drawPaths();
  for (const z of interferenceZones) z.draw(ctx);
  for (const m of movingBlockers) m.draw(ctx);
  for (const b of beacons) b.draw(ctx);
  for (const p of pulses) p.draw(ctx);

  // Tutorial highlight ring
  if (tutorialStep >= 0 && tutorialStep < TUTORIAL_STEPS.length) {
    const target = beaconMap.get(TUTORIAL_STEPS[tutorialStep].targetId);
    if (target) {
      const pulseR = target.radius + 15 + Math.sin(visualTime * 5) * 3;
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(target.x, target.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function loop(timestamp) {
  if (!lastFrameTime) lastFrameTime = timestamp;
  const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
  lastFrameTime = timestamp;
  visualTime += dt;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function togglePause() {
  if (state === GAME_STATE.PLAYING) {
    state = GAME_STATE.PAUSED;
    showOverlay("SECTOR PAUSED", "PAUSED", "Press P or click Resume to continue.", "Resume");
  } else if (state === GAME_STATE.PAUSED) {
    state = GAME_STATE.PLAYING;
    hideOverlay();
  }
}

canvas.addEventListener("click", (event) => {
  if (state !== GAME_STATE.PLAYING) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = CANVAS_WIDTH / rect.width;
  const scaleY = CANVAS_HEIGHT / rect.height;
  const mx = (event.clientX - rect.left) * scaleX;
  const my = (event.clientY - rect.top) * scaleY;

  for (const b of beacons) {
    if (Math.hypot(mx - b.x, my - b.y) <= b.radius + 8) {
      setSelectedBeacon(b);
      advanceTutorial("select", b);
      interactWithBeacon(b);
      break;
    }
  }
});

function resetRoute() {
  if (state !== GAME_STATE.PLAYING) return;
  pulses = [];
  level.beacons.forEach((def, idx) => {
    const b = beacons[idx];
    if (!b) return;
    b.activeRouteIndex = def.activeRouteIndex ?? 0;
    b.ruleIndex = def.ruleIndex ?? 0;
  });
  setStatus("Route reset to defaults and active pulses cleared.");
  updateHud();
}

function cycleSelectedBeacon(step) {
  if (!beacons.length) return;
  const currentIdx = beacons.findIndex((b) => b.selected);
  const nextIdx = currentIdx === -1 ? 0 : (currentIdx + step + beacons.length) % beacons.length;
  const target = beacons[nextIdx];
  setSelectedBeacon(target);
  setStatus(target.getDetails());
}

function interactWithBeacon(beacon) {
  if (!beacon) return;
  if (beacon.type === "source") {
    emitPulse();
    return;
  }
  if (beacon.type === "target") {
    setStatus(beacon.getDetails());
    return;
  }
  if (energy <= 0) {
    setStatus("Out of Energy! Cannot tune converter or switch route.");
    updateHud();
    return;
  }
  const msg = beacon.interact();
  if (msg) {
    energy -= 1;
    const route = validateActiveRoute();
    const lowWarn = energy === 0 ? " [ENERGY EXHAUSTED]" : energy <= 3 ? ` [LOW ENERGY: ${energy}]` : "";
    setStatus(`${msg} ${route.reason}${lowWarn}`);
    advanceTutorial("interact", beacon);
    updateHud();
  }
}

window.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (state === GAME_STATE.TITLE) return;
  const key = event.key.toLowerCase();
  if (key === "p") {
    togglePause();
    return;
  }
  if (key === "r") {
    initLevel(0);
    return;
  }
  if (state !== GAME_STATE.PLAYING) return;

  if (event.code === "Space") {
    event.preventDefault();
    emitPulse();
  } else if (key === "c") {
    resetRoute();
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    cycleSelectedBeacon(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    cycleSelectedBeacon(-1);
  } else if (key === "enter" || key === "e") {
    event.preventDefault();
    const selected = beacons.find((b) => b.selected);
    interactWithBeacon(selected);
  } else if (key === "1") {
    const b = beaconMap.get("RLY");
    setSelectedBeacon(b);
    interactWithBeacon(b);
  } else if (key === "2") {
    const b = beaconMap.get("CNV-A");
    setSelectedBeacon(b);
    interactWithBeacon(b);
  } else if (key === "3") {
    const b = beaconMap.get("CNV-B");
    setSelectedBeacon(b);
    interactWithBeacon(b);
  } else if (key === "4") {
    const b = beaconMap.get("CNV-C");
    setSelectedBeacon(b);
    interactWithBeacon(b);
  }
});

overlayBtn.addEventListener("click", () => {
  if (state === GAME_STATE.PAUSED) {
    togglePause();
  } else if (state === GAME_STATE.WON) {
    startGame(level.id === 1 && LEVELS.length > 1 ? 1 : 0);
  } else {
    initLevel(level.id - 1);
  }
});

overlayReplayBtn.addEventListener("click", () => {
  initLevel(level.id - 1);
});

overlayTitleBtn.addEventListener("click", () => {
  showTitleScreen();
});

btnPlay.addEventListener("click", () => startGame(0));
btnControls.addEventListener("click", () => {
  levelsPanel.classList.add("hidden");
  controlsPanel.classList.toggle("hidden");
});
btnLevels.addEventListener("click", () => {
  controlsPanel.classList.add("hidden");
  levelsPanel.classList.toggle("hidden");
});
btnLevel1.addEventListener("click", () => startGame(0));
btnLevel2.addEventListener("click", () => {
  if (!level1Completed) return;
  startGame(1);
});

btnEmit.addEventListener("click", () => emitPulse());
btnClear.addEventListener("click", () => resetRoute());
btnPause.addEventListener("click", () => togglePause());
btnRestart.addEventListener("click", () => initLevel(0));
btnReplayTutorial.addEventListener("click", () => {
  tutorialStep = 0;
  startGame(0);
});

initLevel(0);
showTitleScreen();
requestAnimationFrame(loop);
