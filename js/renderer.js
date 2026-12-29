(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});
  const {
    LOGICAL_WIDTH,
    LOGICAL_HEIGHT,
    SIGNAL_TYPES,
    COLORS
  } = SignalBeacons.Config;
  const Entities = SignalBeacons.Entities;

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");

    function resizeForDpr() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(LOGICAL_WIDTH * dpr);
      const targetH = Math.round(LOGICAL_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawBackground(state) {
      ctx.fillStyle = COLORS.BACKGROUND;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Subtle coordinate grid
      const step = 40;
      ctx.lineWidth = 1;
      for (let x = 0; x <= LOGICAL_WIDTH; x += step) {
        ctx.strokeStyle = x % 160 === 0 ? COLORS.GRID_MAJOR : COLORS.GRID;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y <= LOGICAL_HEIGHT; y += step) {
        ctx.strokeStyle = y % 160 === 0 ? COLORS.GRID_MAJOR : COLORS.GRID;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_WIDTH, y);
        ctx.stroke();
      }

      // Soft ambient glow behind Source and Target
      const src = Entities.getBeaconById("src", state.beacons);
      const tgt = Entities.getBeaconById("tgt", state.beacons);
      if (src) {
        drawRadialGlow(src.x, src.y, 120, "rgba(56, 189, 248, 0.14)");
      }
      if (tgt) {
        drawRadialGlow(tgt.x, tgt.y, 130, "rgba(52, 211, 153, 0.15)");
      }

      // Subtle sector watermark in top-left of board
      ctx.save();
      ctx.font = '600 11px Consolas, "Courier New", monospace';
      ctx.fillStyle = "rgba(203, 213, 225, 0.78)";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      if (state.level) {
        ctx.fillText(
          state.level.code + " // " + state.level.name.toUpperCase(),
          18,
          16
        );
      }
      ctx.restore();
    }

    function drawRadialGlow(x, y, radius, color) {
      const grad = ctx.createRadialGradient(x, y, 8, x, y, radius);
      grad.addColorStop(0, color);
      grad.addColorStop(1, "rgba(8, 17, 31, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawInterferenceZones(state) {
      state.interferenceZones.forEach(function (zone) {
        ctx.save();
        ctx.fillStyle = COLORS.INTERFERENCE_FILL;
        ctx.strokeStyle = COLORS.INTERFERENCE_BORDER;
        ctx.lineWidth = 1.5;

        // Zone body
        roundRectPath(zone.x, zone.y, zone.width, zone.height, 10);
        ctx.fill();

        ctx.save();
        ctx.clip();
        // Animated horizontal static bars
        const offset = (state.elapsed * 28) % 14;
        ctx.fillStyle = "rgba(192, 132, 252, 0.14)";
        for (let y = zone.y - 14 + offset; y < zone.y + zone.height; y += 14) {
          ctx.fillRect(zone.x, y, zone.width, 4);
        }
        ctx.restore();

        // Dashed perimeter
        ctx.setLineDash([7, 5]);
        roundRectPath(zone.x, zone.y, zone.width, zone.height, 10);
        ctx.stroke();
        ctx.setLineDash([]);

        // Label
        ctx.font = '700 10px Consolas, "Courier New", monospace';
        ctx.fillStyle = "#e9d5ff";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(zone.label, zone.x + zone.width / 2, zone.y - 6);
        ctx.restore();
      });
    }

    function isPathActive(path, state) {
      const fromBeacon = Entities.getBeaconById(path.from, state.beacons);
      if (!fromBeacon || fromBeacon.kind !== "relay") {
        return true;
      }
      const outs = Entities.getOutgoingPaths(fromBeacon.id, state.paths);
      const selected = outs[fromBeacon.activeBranch % outs.length];
      return Boolean(selected && selected.id === path.id);
    }

    function drawPaths(state) {
      state.paths.forEach(function (path) {
        const from = Entities.getBeaconById(path.from, state.beacons);
        const to = Entities.getBeaconById(path.to, state.beacons);
        if (!from || !to) return;

        const active = isPathActive(path, state);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const angle = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);

        ctx.save();
        // Base conduit
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.lineWidth = active ? 8 : 5;
        ctx.strokeStyle = active
          ? "rgba(56, 189, 248, 0.12)"
          : "rgba(71, 85, 105, 0.14)";
        ctx.stroke();

        // Inner dashed signal guide
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.lineWidth = active ? 2.5 : 1.75;
        ctx.strokeStyle = active ? COLORS.PATH_ACTIVE : COLORS.PATH_IDLE;
        ctx.setLineDash([10, 9]);
        ctx.lineDashOffset = active ? -state.elapsed * 38 : 0;
        ctx.stroke();
        ctx.setLineDash([]);

        // Directional chevron at midpoint
        const midCount = dist > 190 ? 2 : 1;
        for (let i = 1; i <= midCount; i += 1) {
          const t = i / (midCount + 1);
          const cx = from.x + dx * t;
          const cy = from.y + dy * t;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(-5, -5);
          ctx.lineTo(5, 0);
          ctx.lineTo(-5, 5);
          ctx.strokeStyle = active ? "#7dd3fc" : "rgba(148, 163, 184, 0.45)";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      });
    }

    function drawMovingBlockers(state) {
      state.movingBlockers.forEach(function (blocker) {
        ctx.save();

        // Patrol track line
        ctx.beginPath();
        ctx.moveTo(blocker.x, blocker.minY - blocker.height / 2);
        ctx.lineTo(blocker.x, blocker.maxY + blocker.height / 2);
        ctx.strokeStyle = "rgba(248, 113, 113, 0.28)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Track end caps
        ctx.fillStyle = "rgba(248, 113, 113, 0.5)";
        ctx.beginPath();
        ctx.arc(blocker.x, blocker.minY - blocker.height / 2, 3.5, 0, Math.PI * 2);
        ctx.arc(blocker.x, blocker.maxY + blocker.height / 2, 3.5, 0, Math.PI * 2);
        ctx.fill();

        const rect = Entities.getBlockerRect(blocker);
        // Glow
        ctx.shadowColor = "rgba(248, 113, 113, 0.55)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = COLORS.BLOCKER_FILL;
        roundRectPath(rect.x, rect.y, rect.width, rect.height, 4);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Hazard diagonal stripes
        ctx.save();
        roundRectPath(rect.x, rect.y, rect.width, rect.height, 4);
        ctx.clip();
        ctx.strokeStyle = COLORS.BLOCKER_STRIPE;
        ctx.lineWidth = 4;
        for (let sy = rect.y - 12; sy < rect.y + rect.height + 16; sy += 11) {
          ctx.beginPath();
          ctx.moveTo(rect.x - 4, sy);
          ctx.lineTo(rect.x + rect.width + 4, sy - 10);
          ctx.stroke();
        }
        ctx.restore();

        // Border
        ctx.strokeStyle = "#fecaca";
        ctx.lineWidth = 1.5;
        roundRectPath(rect.x, rect.y, rect.width, rect.height, 4);
        ctx.stroke();

        // Label at bottom of patrol track
        ctx.font = '700 10px Consolas, "Courier New", monospace';
        ctx.fillStyle = "rgba(254, 202, 202, 0.85)";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(blocker.label, blocker.x, blocker.maxY + blocker.height / 2 + 8);
        ctx.restore();
      });
    }

    function drawBeacons(state) {
      state.beacons.forEach(function (beacon) {
        const isHovered = state.hoveredBeaconId === beacon.id && beacon.kind !== "target";
        const scale = 1 + beacon.pulseAnim * 0.14;

        ctx.save();
        ctx.translate(beacon.x, beacon.y);
        ctx.scale(scale, scale);

        if (isHovered) {
          ctx.beginPath();
          ctx.arc(0, 0, 36, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (beacon.kind === "source") {
          drawSourceBeacon(beacon, state);
        } else if (beacon.kind === "relay") {
          drawRelayBeacon(beacon, state);
        } else if (beacon.kind === "converter") {
          drawConverterBeacon(beacon);
        } else if (beacon.kind === "target") {
          drawTargetBeacon(beacon, state);
        }

        ctx.restore();

        // Label and hotkey below beacon
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.font = '700 11px Consolas, "Courier New", monospace';
        ctx.fillStyle = COLORS.TEXT_PRIMARY;
        ctx.fillText(beacon.label, beacon.x, beacon.y + 34);

        if (beacon.hotkey) {
          ctx.font = '600 10px Consolas, "Courier New", monospace';
          ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
          ctx.fillText("[" + beacon.hotkey + "]", beacon.x, beacon.y + 49);
        }
        ctx.restore();
      });
    }

    function drawSourceBeacon(beacon, state) {
      const sig = SIGNAL_TYPES[beacon.signalType];
      // Pulsing outer ring
      const pulseR = 30 + ((state.elapsed * 20) % 14);
      const pulseAlpha = 1 - ((state.elapsed * 20) % 14) / 14;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, " + (pulseAlpha * 0.4).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Main hexagon body
      drawPolygon(0, 0, 29, 6, Math.PI / 6);
      ctx.fillStyle = COLORS.BEACON_BG;
      ctx.fill();
      ctx.strokeStyle = sig.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner signal symbol
      ctx.font = "700 22px system-ui, sans-serif";
      ctx.fillStyle = sig.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sig.symbol, 0, -1);
    }

    function drawRelayBeacon(beacon, state) {
      const outs = Entities.getOutgoingPaths(beacon.id, state.paths);
      const activePath = outs[beacon.activeBranch % outs.length];
      const target = activePath ? Entities.getBeaconById(activePath.to, state.beacons) : null;

      // Diamond frame
      drawPolygon(0, 0, 29, 4, 0);
      ctx.fillStyle = COLORS.BEACON_BG;
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Active branch pointer arrow
      if (target) {
        const angle = Math.atan2(target.y - beacon.y, target.x - beacon.x);
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-10, -7);
        ctx.lineTo(12, 0);
        ctx.lineTo(-10, 7);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fillStyle = "#7dd3fc";
        ctx.fill();
        ctx.restore();
      }
    }

    function drawConverterBeacon(beacon) {
      const rule = Entities.getActiveRule(beacon);
      const fromSig = SIGNAL_TYPES[rule.from];
      const toSig = SIGNAL_TYPES[rule.to];

      // Rounded octagon-like square node
      ctx.fillStyle = COLORS.BEACON_BG;
      roundRectPath(-30, -24, 60, 48, 12);
      ctx.fill();

      // Split gradient border showing input -> output signal color
      const grad = ctx.createLinearGradient(-30, 0, 30, 0);
      grad.addColorStop(0, fromSig.color);
      grad.addColorStop(1, toSig.color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.8;
      roundRectPath(-30, -24, 60, 48, 12);
      ctx.stroke();

      // Rule badge text: e.g. α→β
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = fromSig.color;
      ctx.fillText(fromSig.symbol, -15, 0);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.fillText("→", 0, 0);
      ctx.fillStyle = toSig.color;
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.fillText(toSig.symbol, 15, 0);
    }

    function drawTargetBeacon(beacon, state) {
      const sig = SIGNAL_TYPES[beacon.requiredType];

      // Outer receiver ring
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.BEACON_BG;
      ctx.fill();
      ctx.strokeStyle = sig.color;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Inner dashed target ring
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Required symbol
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.fillStyle = sig.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sig.symbol, 0, -2);

      // Delivery pips above the target
      const total = state.requiredDeliveries;
      const gap = 14;
      const startX = -((total - 1) * gap) / 2;
      for (let i = 0; i < total; i += 1) {
        ctx.beginPath();
        ctx.arc(startX + i * gap, -43, 4.5, 0, Math.PI * 2);
        if (i < state.deliveries) {
          ctx.fillStyle = sig.color;
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(15, 28, 48, 0.9)";
          ctx.fill();
          ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    function drawPulses(state) {
      state.pulses.forEach(function (pulse) {
        const sig = SIGNAL_TYPES[pulse.type];
        if (!sig) return;

        ctx.save();
        ctx.translate(pulse.x, pulse.y);

        // Glow halo
        ctx.shadowColor = pulse.inInterference ? "#c084fc" : sig.glow;
        ctx.shadowBlur = pulse.inInterference ? 16 : 12;

        ctx.fillStyle = sig.color;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;

        if (sig.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (sig.shape === "triangle") {
          drawPolygon(0, 1, 14.5, 3, -Math.PI / 2);
          ctx.fill();
          ctx.stroke();
        } else {
          drawPolygon(0, 0, 14.5, 4, 0);
          ctx.fill();
          ctx.stroke();
        }

        ctx.shadowBlur = 0;

        // Symbol inside pulse
        ctx.font = "700 13px system-ui, sans-serif";
        ctx.fillStyle = "#08111f";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sig.symbol, 0, sig.shape === "triangle" ? 2 : 0.5);

        // Degraded static flicker ring
        if (pulse.degraded || pulse.inInterference) {
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(192, 132, 252, 0.85)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.rotate(state.elapsed * 5);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();
      });
    }

    function drawEffects(state) {
      state.effects.forEach(function (fx) {
        const t = Math.min(1, fx.age / fx.duration);
        const alpha = 1 - t;
        ctx.save();
        ctx.globalAlpha = alpha;

        if (fx.kind === "ring") {
          const radius = 14 + t * 38;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 3 * (1 - t) + 0.5;
          ctx.stroke();
        } else if (fx.kind === "text") {
          ctx.font = '700 13px Consolas, "Courier New", monospace';
          ctx.fillStyle = fx.color;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(fx.text, fx.x, fx.y - t * 30);
        }

        ctx.restore();
      });
    }

    function drawPolygon(cx, cy, radius, sides, rotation) {
      ctx.beginPath();
      for (let i = 0; i < sides; i += 1) {
        const a = rotation + (i * Math.PI * 2) / sides;
        const x = cx + Math.cos(a) * radius;
        const y = cy + Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    function roundRectPath(x, y, width, height, radius) {
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    function render(state) {
      resizeForDpr();
      ctx.save();

      if (state.shakeTime > 0) {
        const mag = state.shakeIntensity * (state.shakeTime / 0.25);
        const sx = (Math.random() * 2 - 1) * mag;
        const sy = (Math.random() * 2 - 1) * mag;
        ctx.translate(sx, sy);
      }

      drawBackground(state);
      drawInterferenceZones(state);
      drawPaths(state);
      drawMovingBlockers(state);
      drawBeacons(state);
      drawPulses(state);
      drawEffects(state);

      ctx.restore();
    }

    return {
      render: render
    };
  }

  SignalBeacons.Renderer = {
    createRenderer: createRenderer
  };
})();
