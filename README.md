# Sunflower Point-Lines

A procedural 3D point-line sunflower bouquet rendered on a full-viewport HTML5 `<canvas>` with a `#050505` backdrop, subtle motion trails, wind sway physics, and interactive pointer parallax.

## Features

- **Golden-Angle Phyllotaxis ($137.5^\circ$)**: Generates 420 dome-shaped 3D seed points using `GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))`, with radial spacing $r = \sqrt{i / N} \cdot R$ and a smooth `smoothstep`/`lerp` color transition from dark brown at the core to warm amber along the outer ring.
- **Z-Depth-Sorted 3D Point-Line Projection**: Surrounds each seed disk with 34 layered petals (65 particles per petal) combining glowing dot halos and 3D-rotated fibrous hair strokes in a golden-yellow to amber gradient. Each frame, `rotate3D` projects every head particle and sorts them back-to-front by `rz` for accurate 3D overlap.
- **Wind Physics & Organic Stems/Leaves**: Curved stems and two alternating leaf clusters per flower use green-olive point-line particles with precomputed stroke vectors. Phase-offset sine waves bend stems smoothly from anchored base (`t = 1`) to top (`t = 0`) while oscillating head tilt and leaf-tip flutter.
- **Interactive Pointer Parallax**: Tracks mouse, pointer, and touch input (with graceful reset on leave/cancel/blur) and interpolates smoothly via `lerp` so each bloom shifts and tilts toward the cursor proportionally to its `cz` depth.
- **Motion Trails & HiDPI Scaling**: Uses `rgba(5, 5, 5, 0.35)` frame clearing for subtle trails and scales the canvas cleanly with `window.devicePixelRatio`.

## Project Structure

- `index.html` — Document shell with full-viewport `<canvas id="canvas">`
- `style.css` — `#050505` dark background and responsive viewport layout
- `script.js` — Procedural geometry, 3D rotation/projection, physics, and `requestAnimationFrame` render loop
- `README.md` — Project overview and usage

## Running Locally

No build tools or dependencies are required.

1. **Open directly**: Double-click `index.html` or open it in any modern web browser.
2. **Or serve with a local HTTP server**:
   ```bash
   npx serve .
   # or with Python:
   python -m http.server 8000
   ```
   Then visit `http://localhost:8000` (or the port printed by your server).
