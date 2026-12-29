(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});
  const {
    GAME_STATES,
    SIGNAL_TYPES,
    PHYSICS,
    SCORING,
    COLORS
  } = SignalBeacons.Config;
  const Entities = SignalBeacons.Entities;
  const State = SignalBeacons.State;

  function formatTime(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function createGame() {
    const canvas = document.getElementById("game-canvas");
    const canvasFrame = canvas.parentElement;
    const stageWrap = canvasFrame.parentElement;
    const state = State.createInitialState();
    const renderer = SignalBeacons.Renderer.createRenderer(canvas);

    function fitCanvasFrame() {
      const availW = stageWrap.clientWidth;
      const availH = stageWrap.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      const targetAspect =
        SignalBeacons.Config.LOGICAL_WIDTH / SignalBeacons.Config.LOGICAL_HEIGHT;
      let width = availW;
      let height = width / targetAspect;

      if (height > availH) {
        height = availH;
        width = height * targetAspect;
      }

      canvasFrame.style.width = Math.floor(width) + "px";
      canvasFrame.style.height = Math.floor(height) + "px";
    }

    // Cached DOM references
    const dom = {
      score: document.getElementById("hud-score"),
      timer: document.getElementById("hud-timer"),
      pulses: document.getElementById("hud-pulses"),
      stability: document.getElementById("hud-stability"),
      delivered: document.getElementById("hud-delivered"),
      message: document.getElementById("hud-message"),

      btnEmit: document.getElementById("btn-emit"),
      btnPause: document.getElementById("btn-pause"),
      btnRestart: document.getElementById("btn-restart"),

      overlay: document.getElementById("overlay"),
      overlayKicker: document.getElementById("overlay-kicker"),
      overlayTitle: document.getElementById("overlay-title"),
      overlaySubtitle: document.getElementById("overlay-subtitle"),
      overlayMetrics: document.getElementById("overlay-metrics"),
      summaryScore: document.getElementById("summary-score"),
      summaryDelivered: document.getElementById("summary-delivered"),
      summaryTime: document.getElementById("summary-time"),
      summaryPulses: document.getElementById("summary-pulses"),
      btnOverlayPrimary: document.getElementById("btn-overlay-primary"),
      btnOverlaySecondary: document.getElementById("btn-overlay-secondary")
    };

    let rafId = null;
    let lastTimestamp = 0;

    function triggerShake(intensity) {
      state.shakeTime = 0.25;
      state.shakeIntensity = intensity;
    }

    function setMessage(text) {
      state.statusMessage = text;
      dom.message.textContent = text;
    }

    function startGame() {
      State.loadLevelIntoState(state, 0);
      state.mode = GAME_STATES.PLAYING;
      syncHud();
      syncOverlay();
    }

    function restartGame() {
      State.loadLevelIntoState(state, state.levelIndex);
      state.mode = GAME_STATES.PLAYING;
      syncHud();
      syncOverlay();
    }

    function togglePause() {
      if (state.mode === GAME_STATES.PLAYING) {
        state.mode = GAME_STATES.PAUSED;
        setMessage("Paused.");
      } else if (state.mode === GAME_STATES.PAUSED) {
        state.mode = GAME_STATES.PLAYING;
        setMessage("Transmission resumed.");
      }
      syncHud();
      syncOverlay();
    }

    function emitSignal() {
      if (state.mode !== GAME_STATES.PLAYING) return;
      if (state.emitCooldown > 0) return;
      if (state.pulsesRemaining <= 0) {
        setMessage("No pulses remaining.");
        return;
      }

      const src = Entities.getBeaconById("src", state.beacons);
      if (!src) return;
      const outs = Entities.getOutgoingPaths(src.id, state.paths);
      if (outs.length === 0) return;

      state.pulsesRemaining -= 1;
      state.emitCooldown = PHYSICS.EMIT_COOLDOWN;
      src.pulseAnim = 1;

      const pulse = Entities.createSignalPulse(
        src.signalType,
        outs[0].id,
        src.x,
        src.y
      );
      state.pulses.push(pulse);
      state.effects.push(
        Entities.createEffect(src.x, src.y, SIGNAL_TYPES[src.signalType].color, "ring")
      );
      setMessage("Signal " + SIGNAL_TYPES[src.signalType].symbol + " transmitted.");
      syncHud();
    }

    function handleBeaconClick(beaconId) {
      if (state.mode !== GAME_STATES.PLAYING) return;
      const beacon = Entities.getBeaconById(beaconId, state.beacons);
      if (!beacon) return;

      if (beacon.kind === "source") {
        emitSignal();
      } else if (beacon.kind === "relay") {
        const outs = Entities.getOutgoingPaths(beacon.id, state.paths);
        if (outs.length > 1) {
          beacon.activeBranch = (beacon.activeBranch + 1) % outs.length;
          beacon.pulseAnim = 1;
          const dest = Entities.getBeaconById(outs[beacon.activeBranch].to, state.beacons);
          setMessage("Relay routed → " + (dest ? dest.label : "next beacon") + ".");
          state.effects.push(
            Entities.createEffect(beacon.x, beacon.y, "#7dd3fc", "ring")
          );
        }
      } else if (beacon.kind === "converter") {
        const newRule = Entities.cycleConverterRule(beacon);
        setMessage(beacon.label + " tuned to " + newRule.label + ".");
        state.effects.push(
          Entities.createEffect(
            beacon.x,
            beacon.y,
            SIGNAL_TYPES[newRule.to].color,
            "ring"
          )
        );
      } else if (beacon.kind === "target") {
        const req = SIGNAL_TYPES[beacon.requiredType];
        setMessage("TGT requires " + req.name + " (" + req.symbol + ") signals.");
      }
    }

    function endGame(won, reason) {
      state.mode = won ? GAME_STATES.WON : GAME_STATES.LOST;
      state.loseReason = won ? "" : reason;
      state.endedAt = performance.now();

      if (won) {
        const pulseBonus = state.pulsesRemaining * SCORING.PULSE_LEFT_BONUS;
        const timeBonus = Math.ceil(state.timeRemaining) * SCORING.TIME_LEFT_BONUS;
        state.score += pulseBonus + timeBonus;
        setMessage("Mission complete!");
      } else {
        setMessage("Mission failed: " + reason);
      }

      state.lastOutcomeSummary = {
        score: state.score,
        deliveries: state.deliveries,
        required: state.requiredDeliveries,
        timeLeft: Math.max(0, Math.ceil(state.timeRemaining)),
        pulsesLeft: state.pulsesRemaining
      };

      syncHud();
      syncOverlay();
    }

    function checkUnwinnable() {
      if (state.mode !== GAME_STATES.PLAYING) return;
      const needed = state.requiredDeliveries - state.deliveries;
      const possible = state.pulsesRemaining + state.pulses.length;
      if (possible < needed) {
        endGame(false, "OUT OF PULSES");
      }
    }

    function updateMovingBlockers() {
      state.movingBlockers.forEach(function (blocker) {
        const centerY = (blocker.minY + blocker.maxY) / 2;
        const amplitude = (blocker.maxY - blocker.minY) / 2;
        blocker.y =
          centerY + Math.sin(state.elapsed * blocker.speed + blocker.phase) * amplitude;
      });
    }

    function handlePulseArrival(pulse, beacon) {
      if (beacon.kind === "relay") {
        const outs = Entities.getOutgoingPaths(beacon.id, state.paths);
        if (outs.length === 0) {
          pulse.alive = false;
          return;
        }
        const selected = outs[beacon.activeBranch % outs.length];
        pulse.pathId = selected.id;
        pulse.progress = 0;
        pulse.x = beacon.x;
        pulse.y = beacon.y;
        beacon.pulseAnim = 0.7;
        return;
      }

      if (beacon.kind === "converter") {
        const result = Entities.applyConversion(beacon, pulse.type);
        if (!result.converted) {
          pulse.alive = false;
          state.stability = Math.max(0, state.stability - 1);
          triggerShake(5);
          state.effects.push(
            Entities.createEffect(beacon.x, beacon.y - 26, COLORS.DANGER, "text", "NO RULE")
          );
          state.effects.push(
            Entities.createEffect(beacon.x, beacon.y, COLORS.DANGER, "ring")
          );
          setMessage(
            beacon.label +
              " (" +
              result.rule.label +
              ") rejected " +
              SIGNAL_TYPES[pulse.type].symbol +
              ". Stability -1."
          );
          if (state.stability <= 0) {
            endGame(false, "STABILITY LOST");
          }
          return;
        }

        pulse.type = result.nextType;
        pulse.convertedCount += 1;
        state.score += SCORING.CONVERT_BONUS;
        beacon.pulseAnim = 1;

        const outs = Entities.getOutgoingPaths(beacon.id, state.paths);
        if (outs.length === 0) {
          pulse.alive = false;
          return;
        }
        pulse.pathId = outs[0].id;
        pulse.progress = 0;
        pulse.x = beacon.x;
        pulse.y = beacon.y;

        state.effects.push(
          Entities.createEffect(
            beacon.x,
            beacon.y,
            SIGNAL_TYPES[pulse.type].color,
            "ring"
          )
        );
        state.effects.push(
          Entities.createEffect(
            beacon.x,
            beacon.y - 26,
            SIGNAL_TYPES[pulse.type].color,
            "text",
            result.rule.label + " +" + SCORING.CONVERT_BONUS
          )
        );
        return;
      }

      if (beacon.kind === "target") {
        pulse.alive = false;
        beacon.pulseAnim = 1;

        if (pulse.type === beacon.requiredType) {
          state.deliveries += 1;
          const points = pulse.degraded
            ? SCORING.DEGRADED_DELIVERY
            : SCORING.CLEAN_DELIVERY;
          state.score += points;

          state.effects.push(
            Entities.createEffect(beacon.x, beacon.y, COLORS.SUCCESS, "ring")
          );
          state.effects.push(
            Entities.createEffect(
              beacon.x,
              beacon.y - 26,
              pulse.degraded ? COLORS.WARNING : COLORS.SUCCESS,
              "text",
              (pulse.degraded ? "NOISY +" : "CLEAN +") + points
            )
          );
          setMessage(
            pulse.degraded
              ? "Degraded signal delivered (+" + points + ")."
              : "Clean signal delivered (+" + points + ")!"
          );

          if (state.deliveries >= state.requiredDeliveries) {
            endGame(true, "");
          }
        } else {
          state.stability = Math.max(0, state.stability - 1);
          triggerShake(7);
          state.effects.push(
            Entities.createEffect(beacon.x, beacon.y, COLORS.DANGER, "ring")
          );
          state.effects.push(
            Entities.createEffect(
              beacon.x,
              beacon.y - 26,
              COLORS.DANGER,
              "text",
              "WRONG TYPE!"
            )
          );
          setMessage(
            "Wrong signal type! Expected " +
              SIGNAL_TYPES[beacon.requiredType].symbol +
              "."
          );

          if (state.stability <= 0) {
            endGame(false, "STABILITY LOST");
          }
        }
      }
    }

    function updatePulses(dt) {
      let pulseLost = false;

      state.pulses.forEach(function (pulse) {
        if (!pulse.alive || state.mode !== GAME_STATES.PLAYING) return;

        const path = Entities.getPathById(pulse.pathId, state.paths);
        if (!path) {
          pulse.alive = false;
          return;
        }
        const from = Entities.getBeaconById(path.from, state.beacons);
        const to = Entities.getBeaconById(path.to, state.beacons);
        if (!from || !to) {
          pulse.alive = false;
          return;
        }

        // Check if pulse is currently inside an interference zone
        let speedMultiplier = 1;
        pulse.inInterference = false;
        for (let i = 0; i < state.interferenceZones.length; i += 1) {
          const zone = state.interferenceZones[i];
          if (Entities.pointInRect(pulse.x, pulse.y, zone)) {
            pulse.inInterference = true;
            speedMultiplier = Math.min(speedMultiplier, zone.speedFactor);
            pulse.quality = Math.max(
              PHYSICS.MIN_SIGNAL_QUALITY,
              pulse.quality - zone.drainRate * dt
            );
            if (pulse.quality < PHYSICS.DEGRADED_QUALITY_THRESHOLD) {
              pulse.degraded = true;
            }
          }
        }

        const segLen = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
        const speed = PHYSICS.BASE_SIGNAL_SPEED * speedMultiplier;
        pulse.progress += (speed * dt) / segLen;

        if (pulse.progress >= 1) {
          pulse.x = to.x;
          pulse.y = to.y;
          handlePulseArrival(pulse, to);
          if (!pulse.alive) {
            pulseLost = true;
          }
          return;
        }

        pulse.x = from.x + (to.x - from.x) * pulse.progress;
        pulse.y = from.y + (to.y - from.y) * pulse.progress;

        // Check collision with moving blockers
        for (let j = 0; j < state.movingBlockers.length; j += 1) {
          const rect = Entities.getBlockerRect(state.movingBlockers[j]);
          if (
            Entities.circleIntersectsRect(
              pulse.x,
              pulse.y,
              PHYSICS.SIGNAL_RADIUS - 2,
              rect
            )
          ) {
            pulse.alive = false;
            pulseLost = true;
            triggerShake(6);
            state.effects.push(
              Entities.createEffect(pulse.x, pulse.y, COLORS.DANGER, "ring")
            );
            state.effects.push(
              Entities.createEffect(
                pulse.x,
                pulse.y - 16,
                COLORS.DANGER,
                "text",
                "BLOCKED!"
              )
            );
            setMessage("Signal blocked by moving gate!");
            break;
          }
        }
      });

      state.pulses = state.pulses.filter(function (p) {
        return p.alive;
      });

      if (pulseLost) {
        checkUnwinnable();
      }
    }

    function updateEffectsAndAnims(dt) {
      state.beacons.forEach(function (beacon) {
        if (beacon.pulseAnim > 0) {
          beacon.pulseAnim = Math.max(0, beacon.pulseAnim - dt * 3.5);
        }
      });

      state.effects.forEach(function (fx) {
        fx.age += dt;
      });
      state.effects = state.effects.filter(function (fx) {
        return fx.age < fx.duration;
      });

      if (state.shakeTime > 0) {
        state.shakeTime = Math.max(0, state.shakeTime - dt);
      }
    }

    function update(dt) {
      if (state.mode === GAME_STATES.TITLE) {
        // Gentle background animation on title screen
        state.elapsed += dt;
        updateMovingBlockers();
        return;
      }

      if (state.mode === GAME_STATES.PAUSED) {
        return;
      }

      if (state.mode === GAME_STATES.PLAYING) {
        state.elapsed += dt;
        state.emitCooldown = Math.max(0, state.emitCooldown - dt);
        state.timeRemaining -= dt;

        if (state.timeRemaining <= 0) {
          state.timeRemaining = 0;
          endGame(false, "TIME EXPIRED");
          return;
        }

        updateMovingBlockers();
        updatePulses(dt);
        updateEffectsAndAnims(dt);
        syncHud();
        return;
      }

      // WON or LOST: let residual effects finish smoothly
      updateEffectsAndAnims(dt);
    }

    function syncHud() {
      dom.score.textContent = String(state.score);
      dom.timer.textContent = formatTime(state.timeRemaining);
      dom.pulses.textContent = String(state.pulsesRemaining);
      dom.stability.textContent = state.stability + "/" + state.maxStability;
      dom.delivered.textContent = state.deliveries + "/" + state.requiredDeliveries;
      dom.message.textContent = state.statusMessage;

      dom.timer.classList.toggle("warn", state.timeRemaining <= 25 && state.timeRemaining > 10);
      dom.timer.classList.toggle("critical", state.timeRemaining <= 10);
      dom.pulses.classList.toggle("critical", state.pulsesRemaining <= 2 && state.mode === GAME_STATES.PLAYING);
      dom.stability.classList.toggle("critical", state.stability === 1);

      const isPlaying = state.mode === GAME_STATES.PLAYING;
      dom.btnEmit.disabled = !isPlaying || state.pulsesRemaining <= 0;
      dom.btnPause.disabled = !(isPlaying || state.mode === GAME_STATES.PAUSED);
      dom.btnPause.textContent = state.mode === GAME_STATES.PAUSED ? "Resume" : "Pause";
    }

    function syncOverlay() {
      if (state.mode === GAME_STATES.PLAYING) {
        dom.overlay.classList.add("hidden");
        return;
      }

      dom.overlay.classList.remove("hidden");
      dom.overlayTitle.classList.remove("won", "lost");

      if (state.mode === GAME_STATES.TITLE) {
        dom.overlayKicker.textContent = "SECTOR 01 · SIGNAL LAB";
        dom.overlayTitle.textContent = "Translate Signal Beacons";
        dom.overlaySubtitle.textContent =
          "Guide pulses from SRC to TGT. Tune converters so α→β→γ matches the target, choose around static interference, and time the moving gate.";
        dom.overlayMetrics.classList.add("hidden");
        dom.btnOverlayPrimary.textContent = "Start Mission";
        dom.btnOverlaySecondary.classList.add("hidden");
      } else if (state.mode === GAME_STATES.PAUSED) {
        dom.overlayKicker.textContent = "TRANSMISSION HOLD";
        dom.overlayTitle.textContent = "Paused";
        dom.overlaySubtitle.textContent =
          "Resume to continue translating signals, or restart Sector 01.";
        dom.overlayMetrics.classList.add("hidden");
        dom.btnOverlayPrimary.textContent = "Resume";
        dom.btnOverlaySecondary.textContent = "Restart";
        dom.btnOverlaySecondary.classList.remove("hidden");
      } else if (state.mode === GAME_STATES.WON) {
        const s = state.lastOutcomeSummary;
        dom.overlayKicker.textContent = "SECTOR 01 CLEARED";
        dom.overlayTitle.textContent = "Signals Translated";
        dom.overlayTitle.classList.add("won");
        dom.overlaySubtitle.textContent =
          "All required γ signals reached the receiver. Bonus points added for remaining time and pulses.";
        dom.summaryScore.textContent = String(s.score);
        dom.summaryDelivered.textContent = s.deliveries + "/" + s.required;
        dom.summaryTime.textContent = s.timeLeft + "s";
        dom.summaryPulses.textContent = String(s.pulsesLeft);
        dom.overlayMetrics.classList.remove("hidden");
        dom.btnOverlayPrimary.textContent = "Play Again";
        dom.btnOverlaySecondary.classList.add("hidden");
      } else if (state.mode === GAME_STATES.LOST) {
        const s = state.lastOutcomeSummary;
        dom.overlayKicker.textContent = "MISSION FAILED";
        dom.overlayTitle.textContent = state.loseReason || "Signal Lost";
        dom.overlayTitle.classList.add("lost");
        dom.overlaySubtitle.textContent =
          "Check converter rules (α→β→γ) and time emissions so pulses clear the moving gate.";
        dom.summaryScore.textContent = String(s.score);
        dom.summaryDelivered.textContent = s.deliveries + "/" + s.required;
        dom.summaryTime.textContent = s.timeLeft + "s";
        dom.summaryPulses.textContent = String(s.pulsesLeft);
        dom.overlayMetrics.classList.remove("hidden");
        dom.btnOverlayPrimary.textContent = "Retry Sector";
        dom.btnOverlaySecondary.classList.add("hidden");
      }
    }

    function wireControls() {
      dom.btnEmit.addEventListener("click", emitSignal);
      dom.btnPause.addEventListener("click", togglePause);
      dom.btnRestart.addEventListener("click", restartGame);

      dom.btnOverlayPrimary.addEventListener("click", function () {
        if (state.mode === GAME_STATES.TITLE) startGame();
        else if (state.mode === GAME_STATES.PAUSED) togglePause();
        else restartGame();
      });

      dom.btnOverlaySecondary.addEventListener("click", restartGame);
    }

    const input = SignalBeacons.Input.createInputController(
      canvas,
      function () {
        return state;
      },
      {
        onStart: startGame,
        onEmit: emitSignal,
        onTogglePause: togglePause,
        onRestart: restartGame,
        onBeaconClick: handleBeaconClick
      }
    );

    function frame(timestamp) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min(PHYSICS.MAX_DT, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;

      update(dt);
      renderer.render(state);
      rafId = window.requestAnimationFrame(frame);
    }

    function start() {
      fitCanvasFrame();
      window.addEventListener("resize", fitCanvasFrame);
      wireControls();
      input.bind();
      syncHud();
      syncOverlay();
      renderer.render(state);
      rafId = window.requestAnimationFrame(frame);
    }

    return {
      start: start,
      getState: function () {
        return state;
      },
      destroy: function () {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        window.removeEventListener("resize", fitCanvasFrame);
        input.unbind();
      }
    };
  }

  window.addEventListener("DOMContentLoaded", function () {
    const game = createGame();
    SignalBeacons.instance = game;
    game.start();
  });
})();
