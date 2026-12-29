(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});
  const { CONVERSION_RULES } = SignalBeacons.Config;

  function createBeacon(def) {
    return {
      id: def.id,
      label: def.label,
      kind: def.kind, // "source" | "relay" | "converter" | "target"
      x: def.x,
      y: def.y,
      signalType: def.signalType || null,
      requiredType: def.requiredType || null,
      activeBranch: typeof def.activeBranch === "number" ? def.activeBranch : 0,
      ruleIndex: typeof def.ruleIndex === "number" ? def.ruleIndex : 0,
      hotkey: def.hotkey || null,
      pulseAnim: 0
    };
  }

  function createPath(def) {
    return {
      id: def.id,
      from: def.from,
      to: def.to
    };
  }

  function createInterferenceZone(def) {
    return {
      id: def.id,
      label: def.label || "STATIC",
      x: def.x,
      y: def.y,
      width: def.width,
      height: def.height,
      speedFactor: def.speedFactor,
      drainRate: def.drainRate
    };
  }

  function createMovingBlocker(def) {
    return {
      id: def.id,
      label: def.label || "BLOCKER",
      x: def.x,
      y: def.y,
      width: def.width,
      height: def.height,
      minY: def.minY,
      maxY: def.maxY,
      speed: def.speed,
      phase: def.phase || 0
    };
  }

  let nextPulseId = 1;

  function createSignalPulse(type, pathId, x, y) {
    return {
      id: nextPulseId++,
      type: type,
      pathId: pathId,
      progress: 0,
      x: x,
      y: y,
      quality: 100,
      degraded: false,
      inInterference: false,
      convertedCount: 0,
      alive: true
    };
  }

  function createEffect(x, y, color, kind, text) {
    return {
      x: x,
      y: y,
      color: color,
      kind: kind, // "ring" | "text"
      text: text || "",
      age: 0,
      duration: kind === "ring" ? 0.5 : 0.95
    };
  }

  function getActiveRule(beacon) {
    return CONVERSION_RULES[beacon.ruleIndex % CONVERSION_RULES.length];
  }

  function cycleConverterRule(beacon) {
    beacon.ruleIndex = (beacon.ruleIndex + 1) % CONVERSION_RULES.length;
    beacon.pulseAnim = 1;
    return getActiveRule(beacon);
  }

  function applyConversion(beacon, signalType) {
    const rule = getActiveRule(beacon);
    if (rule.from === signalType) {
      return { converted: true, nextType: rule.to, rule: rule };
    }
    return { converted: false, nextType: signalType, rule: rule };
  }

  function getOutgoingPaths(beaconId, paths) {
    return paths.filter(function (p) {
      return p.from === beaconId;
    });
  }

  function getBeaconById(beaconId, beacons) {
    return beacons.find(function (b) {
      return b.id === beaconId;
    }) || null;
  }

  function getPathById(pathId, paths) {
    return paths.find(function (p) {
      return p.id === pathId;
    }) || null;
  }

  function getBlockerRect(blocker) {
    return {
      x: blocker.x - blocker.width / 2,
      y: blocker.y - blocker.height / 2,
      width: blocker.width,
      height: blocker.height
    };
  }

  function pointInRect(px, py, rect) {
    return (
      px >= rect.x &&
      px <= rect.x + rect.width &&
      py >= rect.y &&
      py <= rect.y + rect.height
    );
  }

  function circleIntersectsRect(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= r * r;
  }

  SignalBeacons.Entities = {
    createBeacon: createBeacon,
    createPath: createPath,
    createInterferenceZone: createInterferenceZone,
    createMovingBlocker: createMovingBlocker,
    createSignalPulse: createSignalPulse,
    createEffect: createEffect,
    getActiveRule: getActiveRule,
    cycleConverterRule: cycleConverterRule,
    applyConversion: applyConversion,
    getOutgoingPaths: getOutgoingPaths,
    getBeaconById: getBeaconById,
    getPathById: getPathById,
    getBlockerRect: getBlockerRect,
    pointInRect: pointInRect,
    circleIntersectsRect: circleIntersectsRect
  };
})();
