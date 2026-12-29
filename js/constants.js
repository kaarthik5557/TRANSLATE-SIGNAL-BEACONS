export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

export const ROOM_BOUNDS = {
  x: 36,
  y: 44,
  width: 888,
  height: 452,
  gridSize: 40,
};

export function clampToRoom(x, y, margin = 32) {
  const minX = ROOM_BOUNDS.x + margin;
  const maxX = ROOM_BOUNDS.x + ROOM_BOUNDS.width - margin;
  const minY = ROOM_BOUNDS.y + margin;
  const maxY = ROOM_BOUNDS.y + ROOM_BOUNDS.height - margin;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

export const GAME_STATE = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  WON: "WON",
  LOST: "LOST",
};

export const SIGNAL_TYPES = {
  alpha: { id: "alpha", symbol: "α", label: "Alpha", color: "#38bdf8" },
  beta: { id: "beta", symbol: "β", label: "Beta", color: "#f59e0b" },
  gamma: { id: "gamma", symbol: "γ", label: "Gamma", color: "#10b981" },
};

export const CONVERSION_RULES = [
  { from: "alpha", to: "beta", label: "α→β" },
  { from: "beta", to: "gamma", label: "β→γ" },
  { from: "gamma", to: "alpha", label: "γ→α" },
];
