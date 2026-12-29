(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});

  const SIGNAL_TYPES = {
    ALPHA: {
      id: "ALPHA",
      name: "Alpha",
      symbol: "α",
      color: "#38bdf8",
      glow: "rgba(56, 189, 248, 0.45)",
      shape: "circle"
    },
    BETA: {
      id: "BETA",
      name: "Beta",
      symbol: "β",
      color: "#f59e0b",
      glow: "rgba(245, 158, 11, 0.45)",
      shape: "triangle"
    },
    GAMMA: {
      id: "GAMMA",
      name: "Gamma",
      symbol: "γ",
      color: "#34d399",
      glow: "rgba(52, 211, 153, 0.45)",
      shape: "diamond"
    }
  };

  const CONVERSION_RULES = [
    { id: "A_TO_B", from: "ALPHA", to: "BETA", label: "α→β" },
    { id: "B_TO_C", from: "BETA", to: "GAMMA", label: "β→γ" },
    { id: "C_TO_A", from: "GAMMA", to: "ALPHA", label: "γ→α" }
  ];

  SignalBeacons.Config = {
    LOGICAL_WIDTH: 960,
    LOGICAL_HEIGHT: 540,

    GAME_STATES: {
      TITLE: "TITLE",
      PLAYING: "PLAYING",
      PAUSED: "PAUSED",
      WON: "WON",
      LOST: "LOST"
    },

    SIGNAL_TYPES: SIGNAL_TYPES,
    CONVERSION_RULES: CONVERSION_RULES,

    PHYSICS: {
      MAX_DT: 0.05,
      BASE_SIGNAL_SPEED: 165,
      EMIT_COOLDOWN: 0.3,
      BEACON_HIT_RADIUS: 36,
      SIGNAL_RADIUS: 13,
      DEGRADED_QUALITY_THRESHOLD: 85,
      MIN_SIGNAL_QUALITY: 35
    },

    SCORING: {
      CONVERT_BONUS: 25,
      CLEAN_DELIVERY: 150,
      DEGRADED_DELIVERY: 100,
      PULSE_LEFT_BONUS: 10,
      TIME_LEFT_BONUS: 2
    },

    COLORS: {
      BACKGROUND: "#08111f",
      GRID: "rgba(148, 163, 184, 0.07)",
      GRID_MAJOR: "rgba(56, 189, 248, 0.11)",
      PATH_IDLE: "rgba(100, 116, 139, 0.35)",
      PATH_ACTIVE: "rgba(56, 189, 248, 0.72)",
      INTERFERENCE_FILL: "rgba(192, 132, 252, 0.14)",
      INTERFERENCE_BORDER: "rgba(192, 132, 252, 0.65)",
      BLOCKER_FILL: "#f87171",
      BLOCKER_STRIPE: "#7f1d1d",
      BEACON_BG: "#0f1c30",
      TEXT_PRIMARY: "#e2e8f0",
      TEXT_MUTED: "#94a3b8",
      DANGER: "#f87171",
      SUCCESS: "#34d399",
      WARNING: "#f59e0b"
    }
  };
})();
