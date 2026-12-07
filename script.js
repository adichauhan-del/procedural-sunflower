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

    if (rz !== 0) {
        const cosZ = Math.cos(rz);
        const sinZ = Math.sin(rz);
        const x0 = x * cosZ - y * sinZ;
        const y0 = x * sinZ + y * cosZ;
        x = x0;
        y = y0;
    }

    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    return { x: x1, y: y2, z: z2 };
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.5 degrees
const particles = [];
const shimmerThreads = [];

/**
 * Create subtle horizontal silk shimmer threads in the background.
 */
function initShimmerThreads() {
    shimmerThreads.length = 0;
    const count = 36;
    for (let i = 0; i < count; i++) {
        shimmerThreads.push({
            x: Math.random() * W,
            y: Math.random() * H,
            len: 90 + Math.random() * 220,
            speed: (0.18 + Math.random() * 0.35) * (Math.random() > 0.5 ? 1 : -1),
            alpha: 0.04 + Math.random() * 0.04,
            phase: Math.random() * Math.PI * 2,
            warmth: Math.random()
        });
    }
}

/**
 * Build a thick, fuzzy green stem converging from (cx, cy) toward the bottom-center bouquet bundle.
 */
function buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, thickness = 1.0) {
    const stemPoints = [];
    const bundleX = W * 0.5 + bundleOffsetX * scale;
    const endY = H + 24;
    const stemHeight = Math.max(endY - cy, 180 * scale);
    const stemSegments = Math.max(150, Math.floor(stemHeight / 3.0));
    const archX = (cx < W * 0.5 ? -1 : 1) * 26 * scale;

    for (let s = 0; s < stemSegments; s++) {
        const t = s / stemSegments; // 0 at head/bud, 1 at bottom bundle
        const easeT = t * t * (3 - 2 * t);
        const sx = lerp(cx, bundleX, easeT) + Math.sin(t * Math.PI) * archX;
        const sy = cy + t * stemHeight;
        const sz = lerp(cz, 0, easeT) - Math.sin(t * Math.PI) * 14 * scale;

        const nextT = Math.min(1, t + 0.02);
        const nextEase = nextT * nextT * (3 - 2 * nextT);
        const nx = lerp(cx, bundleX, nextEase) + Math.sin(nextT * Math.PI) * archX;
        const ny = cy + nextT * stemHeight;
        const tx = nx - sx;
        const ty = ny - sy;
        const tLen = Math.hypot(tx, ty) || 1;

        const halfW = (4.2 + t * 1.4) * scale * thickness;
        const fuzzCount = 5;

        for (let w = 0; w < fuzzCount; w++) {
            const offset = (Math.random() - 0.5) * 2 * halfW;
            const rCol = Math.floor(lerp(36, 72, Math.random()));
            const gCol = Math.floor(lerp(76, 122, Math.random()));
            const bCol = Math.floor(lerp(24, 46, Math.random()));

            stemPoints.push({
                x: sx + offset,
                y: sy + (Math.random() - 0.5) * 1.5 * scale,
                z: sz + (Math.random() - 0.5) * halfW,
                t,
                vx: (tx / tLen) * 5.2 * scale + (Math.random() - 0.5) * 1.6 * scale,
                vy: (ty / tLen) * 5.2 * scale,
                size: (0.95 + Math.random() * 0.9) * scale * thickness,
                hasStroke: Math.random() > 0.25,
                color: `rgba(${rCol}, ${gCol}, ${bCol}, ${0.48 + Math.random() * 0.3})`
            });
        }
    }

    return { stemPoints, stemHeight, bundleX, archX };
}

/**
 * Build an organic textured emerald leaf attached at stem fraction `leafT`.
 */
function buildLeafCluster(cx, cy, cz, scale, stemHeight, bundleX, archX, leafT, dir, leafLen, maxWidth, angleBias = 0.25) {
    const leaves = [];
    const easeT = leafT * leafT * (3 - 2 * leafT);
    const lx0 = lerp(cx, bundleX, easeT) + Math.sin(leafT * Math.PI) * archX;
    const ly0 = cy + leafT * stemHeight;

    const count = Math.floor(210 * (leafLen / (80 * scale)));
    for (let i = 0; i < count; i++) {
        const u = Math.pow(Math.random(), 0.85); // 0 (stem) to 1 (tip)
        const v = (Math.random() - 0.5) * 2; // -1 to 1 across width
        const bladeWidth = Math.sin(u * Math.PI) * (1 - u * 0.22) * maxWidth;
        const archY = Math.sin(u * Math.PI * 0.85) * -14 * scale + u * angleBias * leafLen;

        const px = lx0 + dir * u * leafLen;
        const py = ly0 + v * bladeWidth + archY;
        const pz = cz - leafT * 14 + (Math.random() - 0.5) * 10 * scale;

        const veinHighlight = 1 - Math.abs(v);
        const rCol = clamp(Math.floor(lerp(30, 82, u * 0.7 + veinHighlight * 0.3) + (Math.random() - 0.5) * 12), 0, 255);
        const gCol = clamp(Math.floor(lerp(68, 134, u * 0.65 + veinHighlight * 0.35) + (Math.random() - 0.5) * 14), 0, 255);
        const bCol = clamp(Math.floor(lerp(22, 54, u * 0.6) + (Math.random() - 0.5) * 10), 0, 255);

        leaves.push({
            x: px,
            y: py,
            z: pz,
            t: leafT,
            u,
            vx: dir * 4.5 * scale,
            vy: (v * 1.5 + angleBias * 3.0) * scale,
            size: (0.95 + Math.random() * 0.9) * scale,
            hasStroke: Math.random() > 0.32,
            color: `rgba(${rCol}, ${gCol}, ${bCol}, ${0.5 + Math.random() * 0.32})`
        });
    }
    return leaves;
}

/**
 * Build a full blooming sunflower with 3-tone seed dome, green sepal cup (calyx),
 * and 3 overlapping rings of broad painterly petals.
 */
function createSunflower(cx, cy, cz, scale, tiltX, tiltY, phase, options = {}) {
    const {
        bundleOffsetX = 0,
        addHeroLeaf = false
    } = options;

    const headParticles = [];
    const diskRadius = 38 * scale;

    // 1. Concentric 3-Tone Sculpted 3D Seed Center
    const seedCount = 520;
    for (let i = 0; i < seedCount; i++) {
        const rNorm = Math.sqrt(i / seedCount); // 0 to 1
        const r = rNorm * diskRadius;
        const theta = i * GOLDEN_ANGLE;
        const domeZ = Math.cos(rNorm * (Math.PI / 2)) * 20 * scale;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        const jitter = (Math.random() - 0.5) * 12;

        let rCol, gCol, bCol, alpha, size, isFloretRim = false;

        if (rNorm < 0.22) {
            // Zone 1: Small, bright golden-yellow inner eye
            const eyeMix = smoothstep(0.0, 0.22, rNorm);
            rCol = clamp(Math.floor(lerp(255, 228, eyeMix) + jitter * 0.5), 0, 255);
            gCol = clamp(Math.floor(lerp(218, 172, eyeMix) + jitter * 0.5), 0, 255);
            bCol = clamp(Math.floor(lerp(82, 36, eyeMix) + jitter * 0.2), 0, 255);
            alpha = 0.95;
            size = (1.15 + Math.random() * 0.75) * scale;
        } else if (rNorm <= 0.78) {
            // Zone 2: Wide, rich dark-chocolate / espresso ring
            const chocMix = smoothstep(0.22, 0.78, rNorm);
            rCol = clamp(Math.floor(lerp(30, 68, chocMix) + jitter * 0.6), 0, 255);
            gCol = clamp(Math.floor(lerp(13, 30, chocMix) + jitter * 0.4), 0, 255);
            bCol = clamp(Math.floor(lerp(5, 11, chocMix) + jitter * 0.2), 0, 255);
            alpha = 0.96;
            size = (1.2 + Math.random() * 0.9) * scale;
        } else {
            // Zone 3: Textured rust-amber outer floret ring
            const rimMix = smoothstep(0.78, 1.0, rNorm);
            rCol = clamp(Math.floor(lerp(178, 240, rimMix) + jitter), 0, 255);
            gCol = clamp(Math.floor(lerp(86, 154, rimMix) + jitter * 0.7), 0, 255);
            bCol = clamp(Math.floor(lerp(14, 32, rimMix) + jitter * 0.2), 0, 255);
            alpha = 0.9;
            size = (1.15 + Math.random() * 0.85) * scale;
            isFloretRim = true;
        }

        headParticles.push({
            lx: x,
            ly: y,
            lz: domeZ,
            lvx: isFloretRim ? Math.cos(theta) * 3.4 * scale : 0,
            lvy: isFloretRim ? Math.sin(theta) * 3.4 * scale : 0,
            lvz: isFloretRim ? 2.0 * scale : 0,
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

    // 2. Green Sepal Cup (Calyx) & Neck behind the receptacle (crucial for back-turned bloom)
    const sepalCount = 18;
    for (let sp = 0; sp < sepalCount; sp++) {
        const layer = sp % 2;
        const baseAngle = (sp / sepalCount) * Math.PI * 2 + layer * 0.16;
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);
        const sepalLen = (44 + layer * 10) * scale;
        const sepalWidth = 14 * scale;

        for (let st = 0; st < 7; st++) {
            const v = (st / 6) * 2 - 1;
            let prevX = 0;
            let prevY = 0;
            let prevZ = 0;

            for (let seg = 0; seg <= 10; seg++) {
                const u = seg / 10;
                const widthProfile = Math.sin(Math.pow(u, 0.7) * Math.PI) * (1 - u * 0.25);
                const localR = 14 * scale + u * sepalLen;
                const localSpread = v * sepalWidth * widthProfile;
                // Cupped backward around the base of the flower head
                const curlZ = -12 * scale - Math.sin(u * Math.PI * 0.7) * 14 * scale - layer * 4 * scale;

                const px = cosA * localR - sinA * localSpread;
                const py = sinA * localR + cosA * localSpread;

                if (seg > 0) {
                    const uMid = (seg - 0.5) / 10;
                    const rCol = clamp(Math.floor(lerp(32, 68, uMid)), 0, 255);
                    const gCol = clamp(Math.floor(lerp(66, 118, uMid)), 0, 255);
                    const bCol = clamp(Math.floor(lerp(20, 42, uMid)), 0, 255);

                    headParticles.push({
                        lx: prevX,
                        ly: prevY,
                        lz: prevZ,
                        lx2: px,
                        ly2: py,
                        lz2: curlZ,
                        color: `rgba(${rCol}, ${gCol}, ${bCol}, 0.78)`,
                        lineWidth: lerp(1.6, 0.75, uMid) * scale,
                        type: "petalSeg",
                        rx: 0,
                        ry: 0,
                        rz: 0,
                        rx2: 0,
                        ry2: 0,
                        rz2: 0
                    });
                }
                prevX = px;
                prevY = py;
                prevZ = curlZ;
            }
        }
    }

    // 3. Broad, Overlapping Painterly Petals (3 staggered dense rings)
    const petalRings = [
        { count: 24, angleOffset: 0.0, lenBase: 64, widthBase: 19, zBase: 3.5, shadeBias: 0.86 },
        { count: 26, angleOffset: 0.13, lenBase: 76, widthBase: 22, zBase: -1.5, shadeBias: 0.96 },
        { count: 26, angleOffset: 0.25, lenBase: 86, widthBase: 23, zBase: -7.0, shadeBias: 1.0 }
    ];
    const strandsPerPetal = 11;
    const segmentsPerStrand = 12;

    petalRings.forEach((ring, ringIdx) => {
        for (let p = 0; p < ring.count; p++) {
            const baseAngle = (p / ring.count) * Math.PI * 2 + ring.angleOffset;
            const petalLen = (ring.lenBase + ((p + ringIdx) % 3) * 5) * scale;
            const petalWidth = ring.widthBase * scale;

            const cosA = Math.cos(baseAngle);
            const sinA = Math.sin(baseAngle);

            for (let s = 0; s < strandsPerPetal; s++) {
                const v = (s / (strandsPerPetal - 1)) * 2 - 1; // -1 to +1 across petal width
                const absV = Math.abs(v);
                const isEdgeContour = absV > 0.85;
                const ribWeight = 1 - absV;

                let prevX = 0;
                let prevY = 0;
                let prevZ = 0;

                for (let seg = 0; seg <= segmentsPerStrand; seg++) {
                    const u = seg / segmentsPerStrand; // 0 (base) to 1 (rounded tip)
                    // Broad, plush rounded-tip petal profile
                    const widthProfile = Math.pow(Math.sin(u * Math.PI), 0.52) * (0.48 + 0.52 * Math.sin(u * Math.PI * 0.85));

                    const localR = 32 * scale + u * petalLen;
                    const localSpread = v * petalWidth * widthProfile;

                    // Volume: gentle forward lift then soft backward curl + cupped cross-section
                    const curlZ =
                        ring.zBase * scale +
                        Math.sin(u * Math.PI * 0.6) * 7 * scale -
                        Math.pow(u, 1.8) * 16 * scale +
                        (1 - v * v) * 3.5 * scale;

                    const px = cosA * localR - sinA * localSpread;
                    const py = sinA * localR + cosA * localSpread;

                    if (seg > 0) {
                        const uMid = (seg - 0.5) / segmentsPerStrand;
                        // Darker burnt-amber shading at base & overlap seams; luminous golden-yellow body
                        const baseShadow = smoothstep(0.0, 0.34, uMid);
                        const seamShade = 1 - absV * 0.22;

                        let rCol = lerp(192, 255, baseShadow) * seamShade * ring.shadeBias;
                        let gCol = lerp(94, 214, Math.pow(uMid, 0.72)) * seamShade * ring.shadeBias;
                        let bCol = lerp(8, 56, uMid);
                        let alpha = lerp(0.45, 0.78, ribWeight) * lerp(0.92, 0.65, Math.pow(uMid, 2));
                        let lineW = lerp(1.55, 0.85, uMid) * scale;

                        // Delicate bright cream-gold edge highlight along outer contour
                        if (isEdgeContour && uMid > 0.35) {
                            rCol = 255;
                            gCol = lerp(228, 244, uMid);
                            bCol = lerp(120, 165, uMid);
                            alpha = 0.52;
                            lineW = 0.75 * scale;
                        }

                        headParticles.push({
                            lx: prevX,
                            ly: prevY,
                            lz: prevZ,
                            lx2: px,
                            ly2: py,
                            lz2: curlZ,
                            color: `rgba(${clamp(Math.floor(rCol), 0, 255)}, ${clamp(Math.floor(gCol), 0, 255)}, ${clamp(Math.floor(bCol), 0, 255)}, ${alpha.toFixed(3)})`,
                            lineWidth: lineW,
                            type: "petalSeg",
                            rx: 0,
                            ry: 0,
                            rz: 0,
                            rx2: 0,
                            ry2: 0,
                            rz2: 0
                        });
                    }

                    // Soft cream-gold tip highlight dots
                    if (seg === segmentsPerStrand && absV <= 0.65) {
                        headParticles.push({
                            lx: px,
                            ly: py,
                            lz: curlZ,
                            size: (0.8 + ribWeight * 0.5) * scale,
                            color: `rgba(255, 238, 138, ${(0.45 + ribWeight * 0.3).toFixed(2)})`,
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
    });

    // 4. Converging Stem & Leaves
    const { stemPoints, stemHeight, bundleX, archX } = buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, 1.0);
    const leaves = [
        ...buildLeafCluster(cx, cy, cz, scale, stemHeight, bundleX, archX, 0.30, 1, 76 * scale, 28 * scale, 0.26),
        ...buildLeafCluster(cx, cy, cz, scale, stemHeight, bundleX, archX, 0.52, -1, 70 * scale, 26 * scale, 0.28)
    ];

    // Large textured emerald leaf rising between upper-left and lower-left blooms
    if (addHeroLeaf) {
        leaves.push(
            ...buildLeafCluster(cx, cy, cz, scale, stemHeight, bundleX, archX, 0.38, -1, 118 * scale, 42 * scale, -0.32)
        );
    }

    particles.push({ cx, cy, cz, scale, tiltX, tiltY, phase, headParticles, stemPoints, leaves });
}

/**
 * Build the 5th element: an unopened dark green sunflower bud with layered emerald bracts.
 */
function createSunflowerBud(cx, cy, cz, scale, tiltX, tiltY, phase, bundleOffsetX = 0) {
    const headParticles = [];
    const bractCount = 16;

    // Layered dark-emerald bracts cupping an unopened golden-amber core
    for (let b = 0; b < bractCount; b++) {
        const layer = b % 2;
        const baseAngle = (b / bractCount) * Math.PI * 2 + layer * 0.18;
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);
        const bractLen = (36 - layer * 5) * scale;
        const bractWidth = 13 * scale;

        for (let st = 0; st < 7; st++) {
            const v = (st / 6) * 2 - 1;
            let prevX = 0;
            let prevY = 0;
            let prevZ = 0;

            for (let seg = 0; seg <= 10; seg++) {
                const u = seg / 10;
                // Cup inward toward the top of the bud
                const radiusR = Math.sin(u * Math.PI * 0.78) * 22 * scale + (1 - u) * 8 * scale;
                const localSpread = v * bractWidth * Math.sin(u * Math.PI) * (1 - u * 0.25);
                const px = cosA * radiusR - sinA * localSpread;
                const py = -u * bractLen + 14 * scale;
                const pz = sinA * radiusR + cosA * localSpread;

                if (seg > 0) {
                    const uMid = (seg - 0.5) / 10;
                    const rCol = clamp(Math.floor(lerp(24, 58, uMid)), 0, 255);
                    const gCol = clamp(Math.floor(lerp(56, 108, uMid)), 0, 255);
                    const bCol = clamp(Math.floor(lerp(20, 40, uMid)), 0, 255);

                    headParticles.push({
                        lx: prevX,
                        ly: prevY,
                        lz: prevZ,
                        lx2: px,
                        ly2: py,
                        lz2: pz,
                        color: `rgba(${rCol}, ${gCol}, ${bCol}, 0.85)`,
                        lineWidth: lerp(1.5, 0.8, uMid) * scale,
                        type: "petalSeg",
                        rx: 0,
                        ry: 0,
                        rz: 0,
                        rx2: 0,
                        ry2: 0,
                        rz2: 0
                    });
                }
                prevX = px;
                prevY = py;
                prevZ = pz;
            }
        }
    }

    // Subtle golden-amber peek at the bud crown
    for (let i = 0; i < 45; i++) {
        const theta = i * GOLDEN_ANGLE;
        const r = Math.sqrt(i / 45) * 9 * scale;
        headParticles.push({
            lx: Math.cos(theta) * r,
            ly: -22 * scale + Math.random() * 5 * scale,
            lz: Math.sin(theta) * r,
            size: (1.0 + Math.random() * 0.7) * scale,
            color: "rgba(235, 175, 42, 0.8)",
            type: "petalTip",
            rx: 0,
            ry: 0,
            rz: 0
        });
    }

    const { stemPoints, stemHeight, bundleX, archX } = buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, 0.78);
    const leaves = buildLeafCluster(cx, cy, cz, scale, stemHeight, bundleX, archX, 0.42, 1, 62 * scale, 22 * scale, 0.25);

    particles.push({ cx, cy, cz, scale, tiltX, tiltY, phase, headParticles, stemPoints, leaves });
}

function initScene() {
    particles.length = 0;
    const s = Math.min(W, H) / 750;

    // Gathered 5-element bouquet composition
    createSunflower(W * 0.34, H * 0.28, 25, 1.15 * s, 0.15, 0.35, 0.0, {
        bundleOffsetX: -12,
        addHeroLeaf: true
    }); // 1. Top-left hero bloom (three-quarter right)

    createSunflower(W * 0.66, H * 0.38, 8, 0.96 * s, 0.10, -0.40, 1.5, {
        bundleOffsetX: 12
    }); // 2. Mid-right bloom (three-quarter left)

    createSunflower(W * 0.31, H * 0.61, 14, 0.80 * s, -0.15, 0.45, 3.0, {
        bundleOffsetX: -18
    }); // 3. Lower-left bloom (tilted toward upper-right)

    createSunflower(W * 0.67, H * 0.65, -12, 0.78 * s, 0.22, 2.35, 4.2, {
        bundleOffsetX: 18
    }); // 4. Lower-right back-turned bloom (calyx & neck facing viewer)

    createSunflowerBud(W * 0.51, H * 0.16, -22, 0.74 * s, 0.12, -0.18, 2.2, 2); // 5. Top-center-right dark green bud

    // Render each sunflower as a complete depth-sorted unit back-to-front by cz
    particles.sort((a, b) => a.cz - b.cz);
    initShimmerThreads();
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

    // 0. Subtle horizontal silk shimmer lines behind the bouquet
    ctx.lineWidth = 0.65;
    for (let i = 0; i < shimmerThreads.length; i++) {
        const st = shimmerThreads[i];
        st.x += st.speed;
        if (st.x > W + st.len) st.x = -st.len;
        if (st.x < -st.len) st.x = W + st.len;

        const driftY = st.y + Math.sin(time * 0.6 + st.phase) * 4;
        const r = Math.floor(lerp(180, 245, st.warmth));
        const g = Math.floor(lerp(160, 205, st.warmth));
        const b = Math.floor(lerp(110, 140, st.warmth));

        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${st.alpha})`;
        ctx.beginPath();
        ctx.moveTo(st.x, driftY);
        ctx.lineTo(st.x + st.len, driftY);
        ctx.stroke();
    }

    // Render each flower as a complete depth-sorted unit (stem + leaves behind its head)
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

        // 1. Draw Stem (smooth bend from anchored bottom bundle t=1 to swaying top t=0)
        const stem = flower.stemPoints;
        for (let i = 0; i < stem.length; i++) {
            const sp = stem[i];
            const flex = Math.pow(1 - sp.t, 1.35);
            const sx = sp.x + flex * swayX;
            const sy = sp.y + flex * swayY;

            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
            ctx.fill();

            if (sp.hasStroke) {
                ctx.strokeStyle = sp.color;
                ctx.lineWidth = 0.8 * flower.scale;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + sp.vx, sy + sp.vy);
                ctx.stroke();
            }
        }

        // 2. Draw Leaves (stem bend + gentle tip flutter)
        const leaves = flower.leaves;
        for (let i = 0; i < leaves.length; i++) {
            const lp = leaves[i];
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
                ctx.lineWidth = 0.7 * flower.scale;
                ctx.beginPath();
                ctx.moveTo(lx, ly);
                ctx.lineTo(lx + lp.vx * 0.75, ly + lp.vy * 0.75);
                ctx.stroke();
            }
        }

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

        // 4. Draw Flower Head (Calyx + 3-Tone Seed Dome + Broad Painterly Petals)
        const headX = flower.cx + swayX;
        const headY = flower.cy + swayY;
        const domeDepthScale = 22 * flower.scale;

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
