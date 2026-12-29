# G1745: Translate Signal Beacons

A single-screen 2D puzzle game built with HTML5 Canvas, CSS3, and vanilla JavaScript. Route signal pulses from the source beacon (`SRC`) through relays and signal conversion devices to deliver the required signal type to the destination beacon (`TGT`).

---

## Objective

- Connect `SRC` to `TGT` by configuring a valid route and tuning conversion devices so incoming pulses match `TGT`'s required signal (`γ Gamma`).
- Deliver **3** valid `γ` pulses to `TGT` before the timer, pulses, energy, or stability run out.

---

## Signal Types & Translation Mechanic

| Signal | Symbol | Color |
| :--- | :---: | :--- |
| **Alpha** | `α` | Cyan (`#38bdf8`) |
| **Beta** | `β` | Amber (`#f59e0b`) |
| **Gamma** | `γ` | Emerald (`#10b981`) |

- **Conversion Devices (`CNV`)** translate one specific input signal into an output signal:
  - `α → β`
  - `β → γ`
  - `γ → α`
- Sending an unsupported signal type into a converter rejects the pulse and reduces **Stability** by `1`.
- **Relays (`RLY`)** switch the active outgoing branch between two connected beacons.

---

## Hazards

- **Interference Zones (`NOISE`)**: Marked by pulsing red dashed circles. Pulses entering an interference zone are slowed down (`55% SPD`) and highlighted with a red border.
- **Moving Blockers (`BLOCKER`)**: Oscillate along visible dashed track rails. Colliding with a moving blocker destroys the pulse and reduces **Stability** by `1`.

---

## Levels

- **Level 1 (`SECTOR 01 // FIRST RELAY`)**:
  - Calm, beginner-friendly single-path room (`SRC → CNV-A → CNV-B → TGT`) with a 4-step interactive tutorial.
  - No interference zones or moving blockers.
  - Generous resources: `120s` timer, `12` Pulses, `12` Energy.
- **Level 2 (`SECTOR 02 // DUAL INTERFERENCE`)**:
  - Unlocked after completing Level 1 (saved in `localStorage`).
  - Branching layout (`SRC → RLY → CNV-A/CNV-B → CNV-C → TGT`) with a `NOISE` interference zone and two `MovingBlockers`.
  - Tighter resources: `90s` timer, `9` Pulses, `5` Energy.

---

## Controls

### Mouse
- **Click `SRC`** (or **Emit** button): Emit a signal pulse.
- **Click `RLY` / `CNV`**: Select and switch/tune the device (consumes `1` Energy).
- **Click `TGT`**: Inspect target requirements.
- **Footer buttons**: `Emit`, `Clear` (reset route & pulses), `Pause`, `Restart`.

### Keyboard
- `Space`: Emit pulse
- `ArrowLeft` / `ArrowRight`: Cycle selected beacon
- `Enter` / `E`: Activate/tune selected beacon
- `1`–`4`: Quick-interact with `RLY` / `CNV-A` / `CNV-B` / `CNV-C`
- `C`: Reset route & clear active pulses
- `P`: Pause / Resume
- `R`: Restart current level

---

## Technologies Used

- **HTML5 Canvas** (2D rendering, shapes, animations, and hit-testing)
- **CSS3** (Responsive single-screen HUD, overlays, and theme)
- **Vanilla JavaScript (ES Modules)** (`constants.js`, `levels.js`, `entities.js`, `game.js`)

---

## Running Locally

Because the game uses ES modules (`<script type="module">`), serve it over a local HTTP server:

```bash
# Using Node.js
npx serve .

# Or using Python
python -m http.server 8000
```

Then open `http://localhost:8000` (or the printed port) in your browser.

---

## Deploying to GitHub Pages

1. Push the repository to GitHub (`master` or `main` branch).
2. Open your repository **Settings → Pages**.
3. Under **Source**, select **Deploy from a branch**, choose your branch (`master`) and `/ (root)`, then click **Save**.
4. GitHub Pages will publish the game at `https://<username>.github.io/<repository-name>/`.
