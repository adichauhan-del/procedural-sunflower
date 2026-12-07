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
    const diskRadius = 38 * scale;

    // 1. Sculptural 3D Seed Receptacle (Pronounced convex dome + dark velvety core + golden-amber stamen rim)
    const seedCount = 460;
    for (let i = 0; i < seedCount; i++) {
        const t = Math.sqrt(i / seedCount);
        const r = t * diskRadius;
        const theta = i * GOLDEN_ANGLE;
        const domeZ = Math.cos(t * (Math.PI / 2)) * 22 * scale;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;

        const isFloretRim = t > 0.78;
        const coreMix = smoothstep(0.0, 0.78, t);
        const rimMix = smoothstep(0.78, 1.0, t);
        const jitter = (Math.random() - 0.5) * 14;

        let rCol, gCol, bCol, alpha, size;
        if (isFloretRim) {
            // Crisp ring of tiny golden-amber florets / stamens
            rCol = clamp(Math.floor(lerp(185, 252, rimMix) + jitter), 0, 255);
            gCol = clamp(Math.floor(lerp(105, 198, rimMix) + jitter * 0.7), 0, 255);
            bCol = clamp(Math.floor(lerp(16, 48, rimMix) + jitter * 0.2), 0, 255);
            alpha = 0.88;
            size = (1.1 + Math.random() * 0.85) * scale;
        } else {
            // Dark velvety core transitioning toward warm roasted brown
            rCol = clamp(Math.floor(lerp(28, 86, coreMix) + jitter * 0.6), 0, 255);
            gCol = clamp(Math.floor(lerp(12, 42, coreMix) + jitter * 0.4), 0, 255);
            bCol = clamp(Math.floor(lerp(5, 14, coreMix) + jitter * 0.2), 0, 255);
            alpha = 0.94;
            size = (1.15 + Math.random() * 0.95) * scale;
        }

        headParticles.push({
            lx: x,
            ly: y,
            lz: domeZ,
            lvx: isFloretRim ? Math.cos(theta) * 3.2 * scale : 0,
            lvy: isFloretRim ? Math.sin(theta) * 3.2 * scale : 0,
            lvz: isFloretRim ? 1.8 * scale : 0,
            rCol,
            gCol,
            bCol,
            baseAlpha: alpha,
            size,
            isFloretRim,
            type: "seed",
            rx: 0,
            ry: 0,
            rz: 0,
            vx: 0,
            vy: 0
        });
    }

    // 2. Silky Point-Line Petals (Structured longitudinal fiber strands)
    const petalCount = 34;
    const strandCount = 15;
    const segmentsPerStrand = 22;

    for (let p = 0; p < petalCount; p++) {
        const layer = p % 2;
        const baseAngle = (p / petalCount) * Math.PI * 2 + layer * 0.092;
        const petalLen = (72 + (p % 3) * 8) * scale;
        const petalWidth = 14.5 * scale;

        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);

        for (let s = 0; s < strandCount; s++) {
            const v = (s / (strandCount - 1)) * 2 - 1; // -1 to +1 across petal width
            const ribWeight = 1 - Math.abs(v);
            const strandAlpha = lerp(0.36, 0.82, ribWeight) * (layer === 0 ? 1.0 : 0.86);

            let prevX = 0;
            let prevY = 0;
            let prevZ = 0;

            for (let seg = 0; seg <= segmentsPerStrand; seg++) {
                const u = seg / segmentsPerStrand; // 0 (base) to 1 (sharp tip)
                // Swell in lower-mid body, taper to a sharp pointed tip
                const widthProfile = Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - u * 0.35);

                const localR = 34 * scale + u * petalLen;
                const localSpread = v * petalWidth * widthProfile;

                // Curve outward and slightly backward in 3D with subtle cross-sectional cup
                const curlZ =
                    Math.sin(u * Math.PI * 0.65) * 8 * scale -
                    Math.pow(u, 1.7) * 22 * scale +
                    (1 - v * v) * 3.2 * scale +
                    (layer === 0 ? 4.5 : -4.5) * scale;

                const px = cosA * localR - sinA * localSpread;
                const py = sinA * localR + cosA * localSpread;

                if (seg > 0) {
                    const uMid = (seg - 0.5) / segmentsPerStrand;
                    // Warm amber-orange inner base to luminous golden-yellow tip
                    const rCol = clamp(Math.floor(lerp(215, 255, uMid) - Math.abs(v) * 14), 0, 255);
                    const gCol = clamp(Math.floor(lerp(112, 224, uMid) - Math.abs(v) * 20), 0, 255);
                    const bCol = clamp(Math.floor(lerp(10, 68, uMid)), 0, 255);
                    const segAlpha = strandAlpha * lerp(0.95, 0.68, Math.pow(uMid, 2));

                    headParticles.push({
                        lx: prevX,
                        ly: prevY,
                        lz: prevZ,
                        lx2: px,
                        ly2: py,
                        lz2: curlZ,
                        sortZ: (prevZ + curlZ) * 0.5,
                        color: `rgba(${rCol}, ${gCol}, ${bCol}, ${segAlpha.toFixed(3)})`,
                        lineWidth: lerp(0.95, 0.45, uMid) * scale,
                        type: "petalSeg",
                        rx: 0,
                        ry: 0,
                        rz: 0,
                        rx2: 0,
                        ry2: 0,
                        rz2: 0
                    });
                }

                // Fine glowing tip points on central strands
                if (seg === segmentsPerStrand && Math.abs(v) <= 0.45) {
                    headParticles.push({
                        lx: px,
                        ly: py,
                        lz: curlZ,
                        size: (0.75 + ribWeight * 0.55) * scale,
                        color: `rgba(255, 230, 88, ${(0.55 + ribWeight * 0.35).toFixed(2)})`,
                        type: "petalTip",
                        rx: 0,
                        ry: 0,
                        rz: 0
                    });
                }

                prevX = px;
                prevY = py;
                prevZ = curlZ;
            }
        }
    }

    // 3. Curved Particle Stem (Extends gracefully to bottom edge H + 20)
    const stemPoints = [];
    const stemHeight = Math.max(H + 20 - cy, 180 * scale);
    const stemSegments = Math.max(160, Math.floor(stemHeight / 2.8));
    const leanDir = cx < W * 0.5 ? 1 : -1;

    for (let s = 0; s < stemSegments; s++) {
        const t = s / stemSegments; // 0 at head, 1 at viewport bottom
        const curveX = Math.sin(t * Math.PI * 1.15) * 24 * scale * leanDir;
        const nextT = Math.min(1, t + 0.015);
        const tangentX = Math.sin(nextT * Math.PI * 1.15) * 24 * scale * leanDir - curveX;
        const tangentY = (nextT - t) * stemHeight;
        const tangentLen = Math.hypot(tangentX, tangentY) || 1;

        const sx = cx + curveX;
        const sy = cy + t * stemHeight;
        const sz = cz - t * 24;

        for (let w = 0; w < 4; w++) {
            const rCol = Math.floor(lerp(48, 84, Math.random()));
            const gCol = Math.floor(lerp(86, 130, Math.random()));
            const bCol = Math.floor(lerp(26, 46, Math.random()));

            stemPoints.push({
                x: sx + (Math.random() - 0.5) * 6.5 * scale,
                y: sy,
                z: sz + (Math.random() - 0.5) * 6.5 * scale,
                t,
                vx: (tangentX / tangentLen) * 4.5 * scale,
                vy: (tangentY / tangentLen) * 4.5 * scale,
                size: (0.95 + Math.random() * 0.8) * scale,
                hasStroke: Math.random() > 0.32,
                color: `rgba(${rCol}, ${gCol}, ${bCol}, ${0.55 + Math.random() * 0.25})`
            });
        }
    }

    // 4. Two Organic Leaf Clusters along the stem
    const leaves = [];
    const leafPositions = [0.28, 0.52];
    leafPositions.forEach((leafT, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        const lx0 = cx + Math.sin(leafT * Math.PI * 1.15) * 24 * scale * leanDir;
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
            const pz = cz - leafT * 24 + (Math.random() - 0.5) * 10 * scale;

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
    // Balanced 4-bloom bouquet with distinct three-quarter 3D orientations
    createSunflower(W * 0.35, H * 0.28, 25, 1.15 * s, 0.28, 0.42, 0.0);   // Top-left hero (tilted right & down)
    createSunflower(W * 0.66, H * 0.41, 5, 0.96 * s, 0.18, -0.48, 1.5);   // Mid-right (angled left)
    createSunflower(W * 0.33, H * 0.62, 12, 0.80 * s, -0.22, 0.38, 3.0);  // Lower-left (angled right)
    createSunflower(W * 0.65, H * 0.72, -15, 0.74 * s, -0.28, -0.52, 4.2); // Lower-right (angled left & up)

    // Render each sunflower as a complete depth-sorted unit back-to-front by cz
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

        // 1. Draw Stem (smooth bend from anchored base t=1 to swaying top t=0)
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

        // 2. Draw Leaves (stem bend + gentle tip flutter)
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

        // 3. Project head geometry in-place and sort back-to-front by Z-depth
        const head = flower.headParticles;
        for (let i = 0; i < head.length; i++) {
            const hp = head[i];
            const rot = rotate3D(
                { x: hp.lx, y: hp.ly, z: hp.lz },
                dynamicTiltX,
                dynamicTiltY,
                dynamicTiltZ
            );
            hp.rx = rot.x;
            hp.ry = rot.y;

            if (hp.type === "petalSeg") {
                const rot2 = rotate3D(
                    { x: hp.lx2, y: hp.ly2, z: hp.lz2 },
                    dynamicTiltX,
                    dynamicTiltY,
                    dynamicTiltZ
                );
                hp.rx2 = rot2.x;
                hp.ry2 = rot2.y;
                hp.rz = (rot.z + rot2.z) * 0.5;
            } else {
                hp.rz = rot.z;
                if (hp.type === "seed" && hp.isFloretRim) {
                    const rotV = rotate3D(
                        { x: hp.lvx, y: hp.lvy, z: hp.lvz },
                        dynamicTiltX,
                        dynamicTiltY,
                        dynamicTiltZ
                    );
                    hp.vx = rotV.x;
                    hp.vy = rotV.y;
                }
            }
        }
        head.sort((a, b) => a.rz - b.rz);

        // 4. Draw Flower Head (Sculptural Dome + Silky Fiber Strands + Tip Points)
        const headX = flower.cx + swayX;
        const headY = flower.cy + swayY;
        const domeDepthScale = 24 * flower.scale;

        for (let i = 0; i < head.length; i++) {
            const p = head[i];
            const sx = headX + p.rx;
            const sy = headY + p.ry;

            if (p.type === "petalSeg") {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.lineWidth;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(headX + p.rx2, headY + p.ry2);
                ctx.stroke();
            } else if (p.type === "petalTip") {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Subtle back-face shading on the 3D dome receptacle
                const shade = clamp(0.45 + (p.rz / domeDepthScale + 0.5) * 0.55, 0.35, 1.0);
                const r = Math.floor(p.rCol * shade);
                const g = Math.floor(p.gCol * shade);
                const b = Math.floor(p.bCol * shade);
                const fill = `rgba(${r}, ${g}, ${b}, ${p.baseAlpha})`;

                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
                ctx.fill();

                if (p.isFloretRim) {
                    ctx.strokeStyle = fill;
                    ctx.lineWidth = 0.65 * flower.scale;
                    ctx.beginPath();
                    ctx.moveTo(sx, sy);
                    ctx.lineTo(sx + p.vx * 0.6, sy + p.vy * 0.6);
                    ctx.stroke();
                }
            }
        }
    });

    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
