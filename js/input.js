(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, PHYSICS, GAME_STATES } = SignalBeacons.Config;

  function createInputController(canvas, getState, callbacks) {
    function toLogicalPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return { x: -1, y: -1 };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
        y: ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT
      };
    }

    function findBeaconAt(x, y) {
      const state = getState();
      const radiusSq = PHYSICS.BEACON_HIT_RADIUS * PHYSICS.BEACON_HIT_RADIUS;
      for (let i = 0; i < state.beacons.length; i += 1) {
        const b = state.beacons[i];
        const dx = x - b.x;
        const dy = y - b.y;
        if (dx * dx + dy * dy <= radiusSq) {
          return b;
        }
      }
      return null;
    }

    function onMouseMove(event) {
      const state = getState();
      if (state.mode !== GAME_STATES.PLAYING) {
        state.hoveredBeaconId = null;
        canvas.style.cursor = "default";
        return;
      }
      const pt = toLogicalPoint(event.clientX, event.clientY);
      const beacon = findBeaconAt(pt.x, pt.y);
      state.hoveredBeaconId = beacon ? beacon.id : null;
      canvas.style.cursor =
        beacon && beacon.kind !== "target" ? "pointer" : "default";
    }

    function onMouseLeave() {
      const state = getState();
      state.hoveredBeaconId = null;
      canvas.style.cursor = "default";
    }

    function onPointerDown(event) {
      if (event.button !== undefined && event.button !== 0) return;
      const state = getState();
      if (state.mode !== GAME_STATES.PLAYING) return;

      const pt = toLogicalPoint(event.clientX, event.clientY);
      const beacon = findBeaconAt(pt.x, pt.y);
      if (beacon) {
        callbacks.onBeaconClick(beacon.id);
      }
    }

    function onKeyDown(event) {
      if (event.repeat) return;
      const state = getState();
      const key = event.key;

      if (key === " " || key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
      }

      if (key === " " || key === "Enter") {
        if (state.mode === GAME_STATES.TITLE) {
          callbacks.onStart();
        } else if (state.mode === GAME_STATES.PLAYING) {
          callbacks.onEmit();
        } else if (
          (state.mode === GAME_STATES.WON || state.mode === GAME_STATES.LOST) &&
          performance.now() - state.endedAt >= 850
        ) {
          callbacks.onRestart();
        }
        return;
      }

      if (key === "p" || key === "P" || key === "Escape") {
        if (state.mode === GAME_STATES.PLAYING || state.mode === GAME_STATES.PAUSED) {
          callbacks.onTogglePause();
        }
        return;
      }

      if (key === "r" || key === "R") {
        if (state.mode !== GAME_STATES.TITLE) {
          callbacks.onRestart();
        }
        return;
      }

      if (state.mode === GAME_STATES.PLAYING) {
        const match = state.beacons.find(function (b) {
          return b.hotkey === key;
        });
        if (match) {
          callbacks.onBeaconClick(match.id);
        }
      }
    }

    function bind() {
      canvas.addEventListener("mousemove", onMouseMove);
      canvas.addEventListener("mouseleave", onMouseLeave);
      canvas.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("keydown", onKeyDown);
    }

    function unbind() {
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mouseleave", onMouseLeave);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    }

    return {
      bind: bind,
      unbind: unbind
    };
  }

  SignalBeacons.Input = {
    createInputController: createInputController
  };
})();
