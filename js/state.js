(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});
  const { GAME_STATES } = SignalBeacons.Config;
  const Entities = SignalBeacons.Entities;

  function createInitialState() {
    const state = {
      mode: GAME_STATES.TITLE,
      levelIndex: 0,
      level: null,

      beacons: [],
      paths: [],
      interferenceZones: [],
      movingBlockers: [],
      pulses: [],
      effects: [],

      score: 0,
      timeRemaining: 0,
      pulsesRemaining: 0,
      stability: 0,
      maxStability: 0,
      deliveries: 0,
      requiredDeliveries: 0,

      emitCooldown: 0,
      elapsed: 0,
      shakeTime: 0,
      shakeIntensity: 0,

      hoveredBeaconId: null,
      statusMessage: "Ready to transmit.",
      loseReason: "",
      endedAt: 0,
      lastOutcomeSummary: null
    };

    loadLevelIntoState(state, 0);
    return state;
  }

  function loadLevelIntoState(state, levelIndex) {
    const levelDef = SignalBeacons.Levels[levelIndex] || SignalBeacons.Levels[0];

    state.levelIndex = levelIndex;
    state.level = levelDef;

    state.beacons = levelDef.beacons.map(Entities.createBeacon);
    state.paths = levelDef.paths.map(Entities.createPath);
    state.interferenceZones = levelDef.interferenceZones.map(Entities.createInterferenceZone);
    state.movingBlockers = levelDef.movingBlockers.map(Entities.createMovingBlocker);
    state.pulses = [];
    state.effects = [];

    state.score = 0;
    state.timeRemaining = levelDef.timeLimit;
    state.pulsesRemaining = levelDef.startingPulses;
    state.stability = levelDef.maxStability;
    state.maxStability = levelDef.maxStability;
    state.deliveries = 0;
    state.requiredDeliveries = levelDef.requiredDeliveries;

    state.emitCooldown = 0;
    state.elapsed = 0;
    state.shakeTime = 0;
    state.shakeIntensity = 0;

    state.hoveredBeaconId = null;
    state.statusMessage = "Tune CNV-C to β→γ, then transmit.";
    state.loseReason = "";
    state.endedAt = 0;
    state.lastOutcomeSummary = null;
  }

  SignalBeacons.State = {
    createInitialState: createInitialState,
    loadLevelIntoState: loadLevelIntoState
  };
})();
