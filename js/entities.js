import { CONVERSION_RULES, SIGNAL_TYPES } from "./constants.js";

export class Beacon {
  constructor(data) {
    this.id = data.id;
    this.type = data.type; // source | relay | converter | target
    this.label = data.label;
    this.x = data.x;
    this.y = data.y;
    this.radius = 26;
    this.signalType = data.signalType || null;
    this.accepts = data.accepts || null;
    this.next = [...(data.next || [])];
    this.activeRouteIndex = data.activeRouteIndex ?? 0;
    this.ruleIndex = data.ruleIndex ?? 0;
    this.active = data.active !== false;
    this.selected = false;
    this.pulseFlash = 0;
    this.animTime = 0;
  }

  getDetails() {
    const status = this.active ? "ACTIVE" : "INACTIVE";
    if (this.type === "source") {
      return `SRC emits ${SIGNAL_TYPES[this.signalType].symbol} (${SIGNAL_TYPES[this.signalType].label}) · ${status}`;
    }
    if (this.type === "target") {
      return `TGT requires ${SIGNAL_TYPES[this.accepts].symbol} (${SIGNAL_TYPES[this.accepts].label}) · ${status}`;
    }
    if (this.type === "converter") {
      const rule = this.getConversionRule();
      return `${this.label} converts ${rule.label} · ${status}`;
    }
    return `${this.label} routes → ${this.getActiveNextId()} · ${status}`;
  }

  getActiveNextId() {
    if (!this.next.length) return null;
    if (this.type === "relay") {
      return this.next[this.activeRouteIndex % this.next.length];
    }
    return this.next[0];
  }

  getConversionRule() {
    return CONVERSION_RULES[this.ruleIndex % CONVERSION_RULES.length];
  }

  convertSignal(inputType) {
    if (this.type !== "converter" || !this.active) {
      return { ok: false, outputType: null, reason: `${this.label} is inactive.` };
    }
    const rule = this.getConversionRule();
    if (inputType !== rule.from) {
      return {
        ok: false,
        outputType: null,
        reason: `${this.label} (${rule.label}) rejected ${SIGNAL_TYPES[inputType].symbol}.`,
      };
    }
    return { ok: true, outputType: rule.to, reason: null };
  }

  interact() {
    if (this.type === "relay") {
      this.activeRouteIndex = (this.activeRouteIndex + 1) % this.next.length;
      return `RLY switched to ${this.getActiveNextId()}.`;
    }
    if (this.type === "converter") {
      this.ruleIndex = (this.ruleIndex + 1) % CONVERSION_RULES.length;
      return `${this.label} tuned to ${this.getConversionRule().label}.`;
    }
    return null;
  }

  update(dt) {
    this.animTime += dt;
    if (this.pulseFlash > 0) {
      this.pulseFlash = Math.max(0, this.pulseFlash - dt * 2.8);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    const flashAlpha = this.pulseFlash * 0.45;
    let stroke = "#64748b";
    let fill = "#0f172a";

    if (this.type === "source") {
      stroke = SIGNAL_TYPES[this.signalType].color;
    } else if (this.type === "target") {
      stroke = SIGNAL_TYPES[this.accepts].color;
    } else if (this.type === "converter") {
      stroke = SIGNAL_TYPES[this.getConversionRule().to].color;
    } else if (this.type === "relay") {
      stroke = "#cbd5e1";
    }

    if (flashAlpha > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 12, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(56, 189, 248, ${flashAlpha})`;
      ctx.fill();
    }

    // Subtle ambient ring for source and target
    if (this.type === "source") {
      ctx.save();
      ctx.rotate(this.animTime * 0.45);
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = `${stroke}66`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (this.type === "target") {
      const breathe = 1 + Math.sin(this.animTime * 2.4) * 0.06;
      ctx.save();
      ctx.strokeStyle = `${stroke}44`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, (this.radius + 7) * breathe, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Selection ring feedback
    if (this.selected) {
      ctx.save();
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = this.active ? stroke : "#475569";
    ctx.fillStyle = this.active ? fill : "#0a0f1a";

    ctx.beginPath();
    if (this.type === "source") {
      // Hexagon
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(angle) * this.radius;
        const py = Math.sin(angle) * this.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (this.type === "relay") {
      // Diamond
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.closePath();
    } else if (this.type === "converter") {
      // Rounded square
      const s = this.radius * 1.65;
      const r = 8;
      ctx.roundRect(-s / 2, -s / 2, s, s, r);
    } else {
      // Circle for target
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Label
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.label, 0, -5);

    // Sub-label
    ctx.font = "700 11px Segoe UI, sans-serif";
    if (this.type === "source") {
      ctx.fillStyle = SIGNAL_TYPES[this.signalType].color;
      ctx.fillText(SIGNAL_TYPES[this.signalType].symbol, 0, 10);
    } else if (this.type === "target") {
      ctx.fillStyle = SIGNAL_TYPES[this.accepts].color;
      ctx.fillText(`REQ ${SIGNAL_TYPES[this.accepts].symbol}`, 0, 10);
    } else if (this.type === "converter") {
      const rule = this.getConversionRule();
      const inColor = SIGNAL_TYPES[rule.from].color;
      const outColor = SIGNAL_TYPES[rule.to].color;
      ctx.font = "800 11px Segoe UI, sans-serif";
      ctx.fillStyle = inColor;
      ctx.fillText(SIGNAL_TYPES[rule.from].symbol, -11, 10);
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("→", 0, 10);
      ctx.fillStyle = outColor;
      ctx.fillText(SIGNAL_TYPES[rule.to].symbol, 11, 10);
    } else if (this.type === "relay") {
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`→ ${this.getActiveNextId()}`, 0, 10);
    }

    // Subtle active/inactive LED indicator dot
    ctx.beginPath();
    ctx.arc(this.radius - 6, -this.radius + 6, 3.2, 0, Math.PI * 2);
    if (this.active) {
      const blink = 0.65 + 0.35 * Math.sin(this.animTime * 4.5);
      ctx.fillStyle = `rgba(16, 185, 129, ${blink})`;
    } else {
      ctx.fillStyle = "#475569";
    }
    ctx.fill();

    ctx.restore();
  }
}

export class SignalPulse {
  constructor(signalType, fromBeacon, toBeacon, baseSpeed) {
    this.signalType = signalType;
    this.fromBeacon = fromBeacon;
    this.toBeacon = toBeacon;
    this.x = fromBeacon.x;
    this.y = fromBeacon.y;
    this.baseSpeed = baseSpeed;
    this.currentSpeed = baseSpeed;
    const dx = toBeacon.x - fromBeacon.x;
    const dy = toBeacon.y - fromBeacon.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.direction = { x: dx / dist, y: dy / dist };
    this.inInterference = false;
    this.progress = 0;
    this.radius = 8;
    this.alive = true;
  }

  stop() {
    this.alive = false;
    this.currentSpeed = 0;
  }

  update(dt, interferenceZones) {
    if (!this.alive) return;
    const dx = this.toBeacon.x - this.fromBeacon.x;
    const dy = this.toBeacon.y - this.fromBeacon.y;
    const dist = Math.hypot(dx, dy) || 1;

    let speed = this.baseSpeed;
    const wasInInterference = this.inInterference;
    this.inInterference = false;
    let enteredZone = null;
    for (const zone of interferenceZones) {
      if (Math.hypot(this.x - zone.x, this.y - zone.y) <= zone.radius) {
        speed *= zone.speedMultiplier;
        this.inInterference = true;
        if (!wasInInterference) enteredZone = zone;
        break;
      }
    }
    this.currentSpeed = speed;

    this.progress += (speed * dt) / dist;
    if (this.progress >= 1) {
      this.progress = 1;
      this.x = this.toBeacon.x;
      this.y = this.toBeacon.y;
    } else {
      this.x = this.fromBeacon.x + dx * this.progress;
      this.y = this.fromBeacon.y + dy * this.progress;
    }
    return enteredZone;
  }

  draw(ctx) {
    const info = SIGNAL_TYPES[this.signalType];
    ctx.save();

    // Subtle motion glow
    const grad = ctx.createRadialGradient(this.x, this.y, 1, this.x, this.y, this.radius + 8);
    grad.addColorStop(0, `${info.color}88`);
    grad.addColorStop(1, `${info.color}00`);
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.strokeStyle = this.inInterference ? "#ef4444" : "#f8fafc";
    ctx.lineWidth = this.inInterference ? 2 : 1;
    ctx.stroke();

    // Subtle directional nose indicator
    const tipX = this.x + this.direction.x * (this.radius + 5);
    const tipY = this.y + this.direction.y * (this.radius + 5);
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = this.inInterference ? "#fca5a5" : "#e2e8f0";
    ctx.fill();

    ctx.fillStyle = "#04111d";
    ctx.font = "800 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(info.symbol, this.x, this.y + 0.5);
    ctx.restore();
  }
}

export class InterferenceZone {
  constructor(data) {
    this.id = data.id;
    this.x = data.x;
    this.y = data.y;
    this.radius = data.radius;
    this.speedMultiplier = data.speedMultiplier;
    this.label = data.label || "NOISE";
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
  }

  draw(ctx) {
    ctx.save();
    const pulse = 1 + Math.sin(this.time * 2.5) * 0.04;
    const grad = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, this.radius * pulse);
    grad.addColorStop(0, "rgba(239, 68, 68, 0.22)");
    grad.addColorStop(1, "rgba(239, 68, 68, 0.03)");

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * pulse, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.time * 0.35);
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(239, 68, 68, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(248, 113, 113, 0.9)";
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.label, this.x, this.y - this.radius - 7);
    ctx.fillStyle = "rgba(252, 165, 165, 0.75)";
    ctx.font = "600 9px Segoe UI, sans-serif";
    ctx.fillText(`${Math.round(this.speedMultiplier * 100)}% SPD`, this.x, this.y + 3);
    ctx.restore();
  }
}

export class MovingBlocker {
  constructor(data) {
    this.id = data.id;
    this.baseX = data.x;
    this.baseY = data.y;
    this.x = data.x;
    this.y = data.y;
    this.width = data.width;
    this.height = data.height;
    this.axis = data.axis || "y";
    this.range = data.range || 40;
    this.speed = data.speed || 1.5;
    this.time = data.phase || 0;
  }

  update(dt) {
    this.time += dt * this.speed;
    const offset = Math.sin(this.time) * this.range;
    if (this.axis === "x") {
      this.x = this.baseX + offset;
    } else {
      this.y = this.baseY + offset;
    }
  }

  collidesWithCircle(cx, cy, r) {
    const left = this.x - this.width / 2;
    const right = this.x + this.width / 2;
    const top = this.y - this.height / 2;
    const bottom = this.y + this.height / 2;
    const closestX = Math.max(left, Math.min(cx, right));
    const closestY = Math.max(top, Math.min(cy, bottom));
    return Math.hypot(cx - closestX, cy - closestY) <= r;
  }

  draw(ctx) {
    ctx.save();

    // Subtle track rail showing oscillation range
    ctx.strokeStyle = "rgba(239, 68, 68, 0.22)";
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    if (this.axis === "x") {
      ctx.moveTo(this.baseX - this.range, this.baseY);
      ctx.lineTo(this.baseX + this.range, this.baseY);
    } else {
      ctx.moveTo(this.baseX, this.baseY - this.range);
      ctx.lineTo(this.baseX, this.baseY + this.range);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(
      this.x - this.width / 2,
      this.y - this.height / 2,
      this.width,
      this.height,
      4
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(252, 165, 165, 0.85)";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BLOCKER", this.x, this.y - this.height / 2 - 6);
    ctx.restore();
  }
}
