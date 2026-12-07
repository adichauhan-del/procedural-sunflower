const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let W = 0;
let H = 0;
let dpr = 1;

// Math utilities
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
};

/**
 * Rotate a 3D point { x, y, z } around the X, Y, and Z axes (radians).
 */
function rotate3D(p, rx = 0, ry = 0, rz = 0) {
    let { x, y, z } = p;

    // Rotate Z
    if (rz !== 0) {
        const cosZ = Math.cos(rz);
        const sinZ = Math.sin(rz);
        const x0 = x * cosZ - y * sinZ;
        const y0 = x * sinZ + y * cosZ;
        x = x0;
        y = y0;
    }

    // Rotate Y
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    // Rotate X
    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    return { x: x1, y: y2, z: z2 };
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.5 degrees
const particles = [];

// Build a single sunflower (head + stem + leaves)
function createSunflower(cx, cy, cz, scale, tiltX, tiltY, phase) {
    const headParticles = [];

    // 1. Center Seeds (Phyllotaxis spiral using the golden angle)
    const seedCount = 420;
    for (let i = 0; i < seedCount; i++) {
        const t = Math.sqrt(i / seedCount);
        const r = t * 38 * scale;
        const theta = i * GOLDEN_ANGLE;
        const domeZ = Math.cos(t * (Math.PI / 2)) * 12 * scale;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;

        // Smooth transition from dark brown core to warm amber outer ring
        const ringMix = smoothstep(0.45, 0.96, t);
        const jitter = (Math.random() - 0.5) * 18;
        const rCol = clamp(Math.floor(lerp(52, 195, ringMix) + jitter), 0, 255);
        const gCol = clamp(Math.floor(lerp(24, 118, ringMix) + jitter * 0.6), 0, 255);
        const bCol = clamp(Math.floor(lerp(8, 22, ringMix) + jitter * 0.2), 0, 255);
        const alpha = lerp(0.92, 0.85, ringMix);

        headParticles.push({
            lx: x,
            ly: y,
            lz: domeZ,
            size: (1.15 + Math.random() * 1.1) * scale,
            color: `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha})`,
            type: "seed"
        });
    }

    // 2. Layered Petals (Dense point-line particles with glowing dots & fibrous strokes)
    const petalCount = 34;
    for (let p = 0; p < petalCount; p++) {
        const layer = p % 2;
        const baseAngle = (p / petalCount) * Math.PI * 2 + layer * 0.09;
        const petalLen = (68 + (p % 3) * 8) * scale;
        const petalWidth = 15 * scale;
        const pointsInPetal = 65;

        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);

        for (let k = 0; k < pointsInPetal; k++) {
            const u = k / pointsInPetal; // 0 (base) to 1 (tip)
            const v = (Math.random() - 0.5) * 2; // -1 to 1 across width
            const widthProfile = Math.sin(u * Math.PI) * (1 - u * 0.25);

            const localR = 34 * scale + u * petalLen;
            const localSpread = v * petalWidth * widthProfile;
            const curlZ = -Math.sin(u * Math.PI) * 8 * scale + layer * 4 * scale;

            const px = cosA * localR - sinA * localSpread;
            const py = sinA * localR + cosA * localSpread;

            // Golden-yellow to warm amber gradient
            const rCol = clamp(Math.floor(lerp(225, 255, u) - Math.abs(v) * 18), 0, 255);
            const gCol = clamp(Math.floor(lerp(150, 218, u) - Math.abs(v) * 24), 0, 255);
            const bCol = clamp(Math.floor(lerp(12, 48, u)), 0, 255);
            const alpha = 0.58 + Math.random() * 0.34;

            headParticles.push({
                lx: px,
                ly: py,
                lz: curlZ,
                lvx: cosA * 4.5 * scale,
                lvy: sinA * 4.5 * scale,
                lvz: -Math.cos(u * Math.PI) * 2.0 * scale,
                size: (0.9 + Math.random() * 0.95) * scale,
                color: `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha})`,
                glowColor: `rgba(${rCol}, ${gCol}, ${bCol}, 0.16)`,
                hasGlow: Math.random() > 0.72,
                hasStroke: Math.random() > 0.38,
                type: "petal"
            });
        }
    }

    // 3. Curved Particle Stem (Green-olive point-line particles)
    const stemPoints = [];
    const stemSegments = 140;
    const stemHeight = Math.max(H * 0.82 - cy, 170 * scale);
    for (let s = 0; s < stemSegments; s++) {
        const t = s / stemSegments; // 0 at head, 1 at base
        const curveX = Math.sin(t * Math.PI) * 18 * scale;
        const nextT = Math.min(1, t + 0.02);
        const tangentX = Math.sin(nextT * Math.PI) * 18 * scale - curveX;
        const tangentY = (nextT - t) * stemHeight;
        const tangentLen = Math.hypot(tangentX, tangentY) || 1;

        const sx = cx + curveX;
        const sy = cy + t * stemHeight;
        const sz = cz - t * 20;

        for (let w = 0; w < 4; w++) {
            const rCol = Math.floor(lerp(52, 86, Math.random()));
            const gCol = Math.floor(lerp(88, 132, Math.random()));
            const bCol = Math.floor(lerp(28, 48, Math.random()));

            stemPoints.push({
                x: sx + (Math.random() - 0.5) * 6 * scale,
                y: sy,
                z: sz + (Math.random() - 0.5) * 6 * scale,
                t,
                vx: (tangentX / tangentLen) * 4.5 * scale,
                vy: (tangentY / tangentLen) * 4.5 * scale,
                size: (0.95 + Math.random() * 0.85) * scale,
                hasStroke: Math.random() > 0.35,
                color: `rgba(${rCol}, ${gCol}, ${bCol}, ${0.55 + Math.random() * 0.25})`
            });
        }
    }

    // 4. Two Organic Leaf Clusters along the stem
    const leaves = [];
    [0.34, 0.62].forEach((leafT, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        const lx0 = cx + Math.sin(leafT * Math.PI) * 18 * scale;
        const ly0 = cy + leafT * stemHeight;
        const leafLen = (78 - idx * 8) * scale;
        const maxWidth = (30 - idx * 3) * scale;

        for (let i = 0; i < 180; i++) {
            const u = Math.pow(Math.random(), 0.85); // 0 (stem) to 1 (tip)
            const v = (Math.random() - 0.5) * 2; // -1 to 1 across blade
            const bladeWidth = Math.sin(u * Math.PI) * (1 - u * 0.3) * maxWidth;
            const archY = Math.sin(u * Math.PI * 0.85) * -10 * scale + u * 22 * scale;

            const px = lx0 + dir * u * leafLen;
            const py = ly0 + v * bladeWidth + archY;
            const pz = cz - leafT * 20 + (Math.random() - 0.5) * 10 * scale;

            // Green-olive gradient from deep base to lighter olive-sage tip
            const rCol = Math.floor(lerp(48, 98, u) + (Math.random() - 0.5) * 14);
            const gCol = Math.floor(lerp(82, 138, u) + (Math.random() - 0.5) * 16);
            const bCol = Math.floor(lerp(24, 52, u) + (Math.random() - 0.5) * 10);

            leaves.push({
                x: px,
                y: py,
                z: pz,
                t: leafT,
                u,
                vx: dir * 4.2 * scale,
                vy: (v * 1.4 + 0.9) * scale,
                size: (0.9 + Math.random() * 0.85) * scale,
                hasStroke: Math.random() > 0.38,
                color: `rgba(${clamp(rCol, 0, 255)}, ${clamp(gCol, 0, 255)}, ${clamp(bCol, 0, 255)}, ${0.52 + Math.random() * 0.3})`
            });
        }
    });

    particles.push({ cx, cy, cz, scale, tiltX, tiltY, phase, headParticles, stemPoints, leaves });
}

function initScene() {
    particles.length = 0;
    const s = Math.min(W, H) / 750;
    createSunflower(W * 0.36, H * 0.30, 20, 1.15 * s, 0.15, 0.22, 0.0); // Top-left hero
    createSunflower(W * 0.64, H * 0.43, 0, 0.95 * s, 0.10, -0.25, 1.5); // Mid-right
    createSunflower(W * 0.35, H * 0.62, 10, 0.80 * s, -0.10, 0.18, 3.0); // Bottom-left
    createSunflower(W * 0.63, H * 0.72, -15, 0.72 * s, 0.20, -0.35, 4.2); // Bottom-right

    // Render deeper flowers behind closer ones
    particles.sort((a, b) => a.cz - b.cz);
}

// Smooth pointer / touch tracking (normalized -1..1 from viewport center)
const targetPointer = { x: 0, y: 0 };
const pointer = { x: 0, y: 0 };

function updatePointer(clientX, clientY) {
    if (!W || !H) return;
    targetPointer.x = clamp((clientX / W) * 2 - 1, -1, 1);
    targetPointer.y = clamp((clientY / H) * 2 - 1, -1, 1);
}

function resetPointer() {
    targetPointer.x = 0;
    targetPointer.y = 0;
}

window.addEventListener("pointermove", (e) => updatePointer(e.clientX, e.clientY), { passive: true });
window.addEventListener("pointerdown", (e) => updatePointer(e.clientX, e.clientY), { passive: true });
window.addEventListener("pointerleave", resetPointer);
window.addEventListener("pointercancel", resetPointer);
window.addEventListener("blur", resetPointer);
window.addEventListener(
    "touchmove",
    (e) => {
        if (e.touches.length > 0) {
            updatePointer(e.touches[0].clientX, e.touches[0].clientY);
        }
    },
    { passive: true }
);
window.addEventListener("touchend", resetPointer);
window.addEventListener("touchcancel", resetPointer);

function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, W, H);
    initScene();
}

window.addEventListener("resize", resize);
resize();

// Animation Loop
let time = 0;
function animate() {
    time += 0.015;
    pointer.x = lerp(pointer.x, targetPointer.x, 0.06);
    pointer.y = lerp(pointer.y, targetPointer.y, 0.06);

    ctx.fillStyle = "rgba(5, 5, 5, 0.35)"; // Subtle motion trail
    ctx.fillRect(0, 0, W, H);

    particles.forEach((flower) => {
        const depthFactor = 1 + flower.cz * 0.02;
        const cursorShiftX = pointer.x * 16 * flower.scale * depthFactor;
        const cursorShiftY = pointer.y * 12 * flower.scale * depthFactor;
        const cursorTiltX = -pointer.y * 0.22 * depthFactor;
        const cursorTiltY = pointer.x * 0.26 * depthFactor;

        const swayX =
            Math.sin(time + flower.phase) * 8.5 * flower.scale +
            Math.sin(time * 0.45 + flower.phase * 0.7) * 2.5 * flower.scale +
            cursorShiftX;
        const swayY = Math.cos(time * 0.8 + flower.phase) * 4 * flower.scale + cursorShiftY;
        const dynamicTiltX = flower.tiltX + Math.cos(time * 0.7 + flower.phase) * 0.04 + cursorTiltX;
        const dynamicTiltY = flower.tiltY + Math.sin(time + flower.phase) * 0.07 + cursorTiltY;
        const dynamicTiltZ = Math.sin(time * 0.6 + flower.phase) * 0.03;

        // Draw Stem (smooth bend from anchored base t=1 to swaying top t=0)
        flower.stemPoints.forEach((sp) => {
            const flex = Math.pow(1 - sp.t, 1.35);
            const sx = sp.x + flex * swayX;
            const sy = sp.y + flex * swayY;

            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
            ctx.fill();

            if (sp.hasStroke) {
                ctx.strokeStyle = sp.color;
                ctx.lineWidth = 0.75 * flower.scale;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + sp.vx, sy + sp.vy);
                ctx.stroke();
            }
        });

        // Draw Leaves (stem bend + gentle tip flutter)
        flower.leaves.forEach((lp) => {
            const flex = Math.pow(1 - lp.t, 1.35);
            const flutter = lp.u * Math.sin(time * 1.4 + flower.phase + lp.u * 2) * 2.5 * flower.scale;
            const lx = lp.x + flex * swayX + flutter * 0.35;
            const ly = lp.y + flex * swayY + flutter;

            ctx.fillStyle = lp.color;
            ctx.beginPath();
            ctx.arc(lx, ly, lp.size, 0, Math.PI * 2);
            ctx.fill();

            if (lp.hasStroke) {
                ctx.strokeStyle = lp.color;
                ctx.lineWidth = 0.65 * flower.scale;
                ctx.beginPath();
                ctx.moveTo(lx, ly);
                ctx.lineTo(lx + lp.vx * 0.75, ly + lp.vy * 0.75);
                ctx.stroke();
            }
        });

        // Sort head particles by Z depth for realistic 3D overlap
        const projected = flower.headParticles.map((hp) => {
            const rot = rotate3D(
                { x: hp.lx, y: hp.ly, z: hp.lz },
                dynamicTiltX,
                dynamicTiltY,
                dynamicTiltZ
            );
            if (hp.type === "petal") {
                const rotV = rotate3D(
                    { x: hp.lvx, y: hp.lvy, z: hp.lvz },
                    dynamicTiltX,
                    dynamicTiltY,
                    dynamicTiltZ
                );
                return { ...hp, rx: rot.x, ry: rot.y, rz: rot.z, vx: rotV.x, vy: rotV.y };
            }
            return { ...hp, rx: rot.x, ry: rot.y, rz: rot.z };
        });
        projected.sort((a, b) => a.rz - b.rz);

        // Draw Flower Head (Glowing Dots + Fibrous Lines)
        projected.forEach((p) => {
            const sx = flower.cx + swayX + p.rx;
            const sy = flower.cy + swayY + p.ry;

            if (p.hasGlow) {
                ctx.fillStyle = p.glowColor;
                ctx.beginPath();
                ctx.arc(sx, sy, p.size * 2.3, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
            ctx.fill();

            // Point-line hair stroke on petals
            if (p.type === "petal" && p.hasStroke) {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 0.7 * flower.scale;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + p.vx * 0.6, sy + p.vy * 0.6);
                ctx.stroke();
            }
        });
    });

    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
