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
    let x = p.x !== undefined ? p.x : p.lx;
    let y = p.y !== undefined ? p.y : p.ly;
    let z = p.z !== undefined ? p.z : p.lz;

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

/**
 * Create a linear gradient safely, guarding against zero-length or non-finite coordinates.
 */
function safeLinearGradient(x0, y0, x1, y1) {
    if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
        return ctx.createLinearGradient(0, 0, 1, 1);
    }
    if (Math.hypot(x1 - x0, y1 - y0) < 1) {
        return ctx.createLinearGradient(x0, y0, x0 + 1, y0 + 1);
    }
    return ctx.createLinearGradient(x0, y0, x1, y1);
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.5 degrees
const flowers = [];
const backgroundLeaves = [];
const shimmerThreads = [];

/**
 * Subtle horizontal silk shimmer threads in the dark #050505 background.
 */
function initShimmerThreads() {
    shimmerThreads.length = 0;
    for (let i = 0; i < 48; i++) {
        shimmerThreads.push({
            x: W * 0.22 + Math.random() * W * 0.56,
            y: H * 0.12 + Math.random() * H * 0.72,
            len: 70 + Math.random() * 190,
            speed: (0.14 + Math.random() * 0.28) * (Math.random() > 0.5 ? 1 : -1),
            alpha: 0.04 + Math.random() * 0.04,
            phase: Math.random() * Math.PI * 2,
            warmth: Math.random()
        });
    }
}

/**
 * Build a thick, lush green stem gathering into the bundle at (W * 0.52, H + 10).
 */
function buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, thickness = 1.0) {
    const bundleX = W * 0.52 + bundleOffsetX * scale;
    const endY = H + 10;
    const stemHeight = Math.max(endY - cy, 160 * scale);
    const archX = (cx < W * 0.52 ? -1 : 1) * 18 * scale;

    const spinePoints = [];
    const spineSteps = 44;
    for (let s = 0; s <= spineSteps; s++) {
        const t = s / spineSteps;
        const easeT = t * t * (3 - 2 * t);
        const sx = lerp(cx, bundleX, easeT) + Math.sin(t * Math.PI) * archX;
        const sy = cy + t * stemHeight;
        spinePoints.push({ x: sx, y: sy, t });
    }

    const stemStrokes = [];
    const strokeCount = Math.floor(stemHeight * 0.85);
    for (let i = 0; i < strokeCount; i++) {
        const t = Math.random();
        const easeT = t * t * (3 - 2 * t);
        const sx = lerp(cx, bundleX, easeT) + Math.sin(t * Math.PI) * archX;
        const sy = cy + t * stemHeight;

        const nextT = Math.min(1, t + 0.02);
        const nextEase = nextT * nextT * (3 - 2 * nextT);
        const nx = lerp(cx, bundleX, nextEase) + Math.sin(nextT * Math.PI) * archX;
        const ny = cy + nextT * stemHeight;
        const tx = nx - sx;
        const ty = ny - sy;
        const tLen = Math.hypot(tx, ty) || 1;

        const halfW = (4.8 + t * 1.4) * scale * thickness;
        const offset = (Math.random() - 0.5) * 2 * halfW;
        const rCol = Math.floor(lerp(18, 56, Math.random()));
        const gCol = Math.floor(lerp(66, 118, Math.random()));
        const bCol = Math.floor(lerp(18, 42, Math.random()));

        stemStrokes.push({
            x: sx + offset,
            y: sy,
            t,
            vx: (tx / tLen) * (3 + Math.random() * 3) * scale,
            vy: (ty / tLen) * (3 + Math.random() * 3) * scale,
            size: (0.8 + Math.random() * 0.7) * scale * thickness,
            color: `rgba(${rCol}, ${gCol}, ${bCol}, ${(0.45 + Math.random() * 0.35).toFixed(2)})`
        });
    }

    return {
        spinePoints,
        stemStrokes,
        stemWidth: 9.5 * scale * thickness,
        stemHeight,
        bundleX,
        archX
    };
}

/**
 * Build a solid-core emerald leaf with glowing green vein strokes (rendered strictly behind flower heads).
 */
function createEmeraldLeaf(anchorX, anchorY, scale, angle, length, width, heartShaped = false, phase = 0, stemT = 0.5) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const outline = [];
    const steps = 16;

    const getWidth = (u) => {
        const s = Math.max(0, Math.sin(clamp(u, 0, 1) * Math.PI));
        if (heartShaped) {
            return Math.pow(s, 0.52) * (1.15 - u * 0.35) * width;
        }
        return Math.pow(s, 0.65) * (1 - u * 0.25) * width;
    };

    for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const w = getWidth(u);
        const lx = u * length;
        outline.push({
            x: anchorX + cosA * lx - sinA * w,
            y: anchorY + sinA * lx + cosA * w
        });
    }
    for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const w = getWidth(u);
        const lx = u * length;
        outline.push({
            x: anchorX + cosA * lx + sinA * w,
            y: anchorY + sinA * lx - cosA * w
        });
    }

    const strokes = [];
    const veinCount = heartShaped ? 18 : 12;
    for (let v = 0; v < veinCount; v++) {
        const side = v % 2 === 0 ? 1 : -1;
        const uBase = 0.1 + (v / veinCount) * 0.72;
        const wMax = getWidth(uBase);

        for (let k = 0; k < 6; k++) {
            const frac = k / 6;
            const u = clamp(uBase + frac * 0.16, 0, 1);
            const ly = side * frac * wMax * 0.92;
            const lx = u * length;
            const px = anchorX + cosA * lx - sinA * ly;
            const py = anchorY + sinA * lx + cosA * ly;

            strokes.push({
                x: px,
                y: py,
                vx: cosA * 3.5 * scale - sinA * side * 2.5 * scale,
                vy: sinA * 3.5 * scale + cosA * side * 2.5 * scale,
                color: `rgba(${Math.floor(lerp(42, 92, frac))}, ${Math.floor(lerp(115, 178, frac))}, ${Math.floor(lerp(35, 68, frac))}, 0.55)`,
                lineWidth: 0.9 * scale
            });
        }
    }

    for (let m = 0; m < 18; m++) {
        const u = m / 18;
        strokes.push({
            x: anchorX + cosA * u * length,
            y: anchorY + sinA * u * length,
            vx: cosA * 5 * scale,
            vy: sinA * 5 * scale,
            color: "rgba(95, 172, 65, 0.65)",
            lineWidth: 1.2 * scale
        });
    }

    const fuzzCount = heartShaped ? 130 : 75;
    for (let f = 0; f < fuzzCount; f++) {
        const u = Math.pow(Math.random(), 0.85);
        const side = (Math.random() - 0.5) * 2;
        const wMax = getWidth(u);
        const lx = u * length;
        const ly = side * wMax * 0.95;
        const isRim = Math.abs(side) > 0.84;

        strokes.push({
            x: anchorX + cosA * lx - sinA * ly,
            y: anchorY + sinA * lx + cosA * ly,
            vx: cosA * 3.2 * scale,
            vy: sinA * 3.2 * scale,
            color: isRim
                ? "rgba(115, 195, 78, 0.45)"
                : `rgba(${Math.floor(lerp(24, 64, u))}, ${Math.floor(lerp(84, 148, u))}, ${Math.floor(lerp(24, 52, u))}, 0.55)`,
            lineWidth: (isRim ? 0.75 : 0.95) * scale
        });
    }

    return {
        anchorX,
        anchorY,
        tipX: anchorX + cosA * length,
        tipY: anchorY + sinA * length,
        outline,
        strokes,
        phase,
        stemT,
        scale
    };
}

/**
 * Build a soft rounded-tip petal with opaque gradient fill and 40 glowing hairline strokes.
 */
function buildPainterlyPetal(baseAngle, petalLen, petalWidth, zBase, scale, isInner) {
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);
    const rufflePhase = Math.random() * Math.PI * 2;

    const samplePoint = (rawU, vSide) => {
        const u = clamp(rawU, 0, 1);
        const sinU = Math.max(0, Math.sin(u * Math.PI));
        const ruffle = u > 0.68 ? Math.sin(u * 18 + rufflePhase) * 1.0 * scale : 0;
        // Classic sunflower petal: broad mid-body tapering to a soft pointed tip
        const widthProfile = Math.pow(sinU, 0.58) * (1 - Math.pow(u, 2.2) * 0.45);
        const localR = 27 * scale + u * petalLen;
        const localSpread = vSide * petalWidth * widthProfile + ruffle;
        const curlZ = zBase + Math.sin(u * Math.PI * 0.65) * 5.5 * scale - Math.pow(u, 1.75) * 15 * scale;

        return {
            lx: cosA * localR - sinA * localSpread,
            ly: sinA * localR + cosA * localSpread,
            lz: curlZ
        };
    };

    // Soft pointed-tip petal contour
    const contour = [];
    const steps = 9;
    for (let i = 0; i <= steps; i++) contour.push(samplePoint(i / steps, 1));
    contour.push(samplePoint(0.985, 0.32));
    contour.push(samplePoint(1.0, 0.0));
    contour.push(samplePoint(0.985, -0.32));
    for (let i = steps; i >= 0; i--) contour.push(samplePoint(i / steps, -1));

    const basePt = samplePoint(0.0, 0.0);
    const tipPt = samplePoint(1.0, 0.0);
    const midPt = samplePoint(0.5, 0.0);

    // 70 dense glowing golden-yellow & cream-white hairline strokes + fuzzy illuminated edge hairs
    const microStrokes = [];
    const strokeCount = 70;
    for (let k = 0; k < strokeCount; k++) {
        const isRim = k < 20;
        const u = isRim ? 0.22 + (k / 20) * 0.76 : Math.pow(Math.random(), 0.85) * 0.94;
        const v = isRim ? (k % 2 === 0 ? 0.96 : -0.96) : (Math.random() - 0.5) * 1.75;

        const pt = samplePoint(u, v);
        // Edge hairs flare slightly outward for a fuzzy glowing contour
        const vEnd = isRim ? v * 1.08 : v;
        const ptNext = samplePoint(Math.min(1.0, u + 0.075), vEnd);

        let color;
        if (isRim) {
            color = `rgba(255, 246, 200, ${(0.42 + Math.random() * 0.35).toFixed(2)})`;
        } else if (u < 0.24) {
            color = `rgba(${Math.floor(lerp(135, 205, u / 0.24))}, ${Math.floor(lerp(62, 118, u / 0.24))}, 12, ${(0.5 + Math.random() * 0.3).toFixed(2)})`;
        } else {
            color = `rgba(255, ${Math.floor(lerp(182, 232, u))}, ${Math.floor(lerp(36, 112, u))}, ${(0.46 + Math.random() * 0.34).toFixed(2)})`;
        }

        microStrokes.push({
            lx: pt.lx,
            ly: pt.ly,
            lz: pt.lz + 0.45 * scale,
            lx2: ptNext.lx,
            ly2: ptNext.ly,
            lz2: ptNext.lz + 0.45 * scale,
            color,
            lineWidth: (isRim ? 0.75 : 0.7 + Math.random() * 0.45) * scale
        });
    }

    return {
        type: "petal",
        contour,
        basePt,
        tipPt,
        midPt,
        microStrokes,
        isInner,
        sortZ: 0
    };
}

/**
 * Build a green sepal leaf for the 3D calyx cup.
 */
function buildSepal(baseAngle, sepalLen, sepalWidth, zOffset, scale) {
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);

    const samplePoint = (rawU, vSide) => {
        const u = clamp(rawU, 0, 1);
        const sinU = Math.max(0, Math.sin(u * Math.PI));
        const widthProfile = Math.pow(sinU, 0.65) * (1 - u * 0.35);
        const localR = 8 * scale + u * sepalLen;
        const localSpread = vSide * sepalWidth * widthProfile;
        const curlZ = zOffset - Math.sin(u * Math.PI * 0.65) * 10 * scale - u * 12 * scale;
        return {
            lx: cosA * localR - sinA * localSpread,
            ly: sinA * localR + cosA * localSpread,
            lz: curlZ
        };
    };

    const contour = [];
    const steps = 7;
    for (let i = 0; i <= steps; i++) contour.push(samplePoint(i / steps, 1));
    for (let i = steps; i >= 0; i--) contour.push(samplePoint(i / steps, -1));

    const microStrokes = [];
    for (let k = 0; k < 16; k++) {
        const u = Math.random() * 0.88;
        const v = (Math.random() - 0.5) * 1.5;
        const pt = samplePoint(u, v);
        const pt2 = samplePoint(Math.min(1, u + 0.1), v);
        microStrokes.push({
            lx: pt.lx,
            ly: pt.ly,
            lz: pt.lz,
            lx2: pt2.lx,
            ly2: pt2.ly,
            lz2: pt2.lz,
            color: `rgba(${Math.floor(lerp(32, 82, u))}, ${Math.floor(lerp(95, 158, u))}, ${Math.floor(lerp(24, 56, u))}, 0.72)`,
            lineWidth: 0.85 * scale
        });
    }

    return {
        type: "sepal",
        contour,
        basePt: samplePoint(0, 0),
        tipPt: samplePoint(1, 0),
        midPt: samplePoint(0.5, 0),
        microStrokes,
        sortZ: 0
    };
}

/**
 * Build a full blooming sunflower: 24 outer + 22 inner petals, 500-dot 3-tone receptacle,
 * 16-sepal calyx cup, and converging stem.
 */
function createSunflower(cx, cy, cz, scale, tiltX, tiltY, phase, bundleOffsetX = 0, isBackTurned = false) {
    const headItems = [];
    const diskRadius = 36 * scale;

    // 1. 24 Outer Petals + 22 Inner Staggered Petals
    const outerCount = 24;
    for (let p = 0; p < outerCount; p++) {
        const angle = (p / outerCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
        const len = (72 + (Math.random() - 0.5) * 14) * scale;
        const wid = (18 + (Math.random() - 0.5) * 3) * scale;
        headItems.push(buildPainterlyPetal(angle, len, wid, -5 * scale, scale, false));
    }

    const innerCount = 22;
    for (let p = 0; p < innerCount; p++) {
        const angle = (p / innerCount) * Math.PI * 2 + Math.PI / innerCount + (Math.random() - 0.5) * 0.06;
        const len = (62 + (Math.random() - 0.5) * 12) * scale;
        const wid = (16.5 + (Math.random() - 0.5) * 3) * scale;
        headItems.push(buildPainterlyPetal(angle, len, wid, 2 * scale, scale, true));
    }

    // 2. Sculpted Green Sepal Cup (Calyx)
    const calyxItems = [];
    const sepalCount = 16;
    for (let s = 0; s < sepalCount; s++) {
        const layer = s % 2;
        const angle = (s / sepalCount) * Math.PI * 2 + layer * 0.18;
        const len = (40 + layer * 8) * scale;
        const wid = 13 * scale;
        const sepal = buildSepal(angle, len, wid, (-10 - layer * 4) * scale, scale);
        if (isBackTurned) {
            calyxItems.push(sepal);
        } else {
            headItems.push(sepal);
        }
    }

    // 3. 3-Tone Velvety Center Disk (#1b0b03 base + 500 golden-angle phyllotaxis dots)
    const domePerimeter = [];
    const perimSteps = 28;
    for (let i = 0; i < perimSteps; i++) {
        const a = (i / perimSteps) * Math.PI * 2;
        domePerimeter.push({
            lx: Math.cos(a) * diskRadius * 1.02,
            ly: Math.sin(a) * diskRadius * 1.02,
            lz: -2 * scale
        });
    }

    const seedDots = [];
    const seedCount = 500;
    for (let i = 0; i < seedCount; i++) {
        const rNorm = Math.sqrt(i / seedCount);
        const r = rNorm * diskRadius;
        const theta = i * GOLDEN_ANGLE;
        const domeZ = Math.cos(rNorm * (Math.PI / 2)) * 20 * scale;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        const jitter = (Math.random() - 0.5) * 12;

        let rCol, gCol, bCol, size, isStamen = false;

        if (rNorm < 0.18) {
            // Bright golden-yellow center cluster (r < 0.18)
            rCol = clamp(Math.floor(248 + jitter * 0.4), 0, 255);
            gCol = clamp(Math.floor(204 + jitter * 0.5), 0, 255);
            bCol = clamp(Math.floor(54 + jitter * 0.4), 0, 255);
            size = (1.15 + Math.random() * 0.75) * scale;
            isStamen = true;
        } else if (rNorm <= 0.76) {
            // Deep dark-brown ring (0.18 - 0.76)
            const midMix = smoothstep(0.18, 0.76, rNorm);
            rCol = clamp(Math.floor(lerp(24, 58, midMix) + jitter * 0.5), 0, 255);
            gCol = clamp(Math.floor(lerp(10, 24, midMix) + jitter * 0.3), 0, 255);
            bCol = clamp(Math.floor(lerp(4, 9, midMix) + jitter * 0.2), 0, 255);
            size = (1.2 + Math.random() * 0.85) * scale;
        } else {
            // Warm rust-orange outer ring (0.76 - 1.0)
            const rimMix = smoothstep(0.76, 1.0, rNorm);
            rCol = clamp(Math.floor(lerp(170, 234, rimMix) + jitter), 0, 255);
            gCol = clamp(Math.floor(lerp(76, 136, rimMix) + jitter * 0.6), 0, 255);
            bCol = clamp(Math.floor(lerp(12, 26, rimMix) + jitter * 0.2), 0, 255);
            size = (1.1 + Math.random() * 0.8) * scale;
            isStamen = true;
        }

        seedDots.push({
            lx: x,
            ly: y,
            lz: domeZ,
            lvx: isStamen ? Math.cos(theta) * 2.8 * scale : 0,
            lvy: isStamen ? Math.sin(theta) * 2.8 * scale : 0,
            lvz: isStamen ? 1.8 * scale : 0,
            rCol,
            gCol,
            bCol,
            size,
            isStamen
        });
    }

    const receptacle = {
        type: "receptacle",
        domePerimeter,
        apex: { lx: 0, ly: 0, lz: 16 * scale },
        seedDots,
        diskRadius,
        sortZ: 0
    };

    if (!isBackTurned) {
        headItems.push(receptacle);
    }

    const stem = buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, 1.0);

    flowers.push({
        cx,
        cy,
        cz,
        scale,
        tiltX,
        tiltY,
        phase,
        isBackTurned,
        headItems,
        calyxItems,
        receptacle,
        stem
    });
}

/**
 * Top-center unopened sunflower bud: 12 pointed, overlapping dark-emerald sepals/bracts (#164a1c to #2d7a32).
 */
function createSunflowerBud(cx, cy, cz, scale, tiltX, tiltY, phase, bundleOffsetX = 0) {
    const headItems = [];

    // Subtle golden-amber inner bud heart tucked inside the sepals
    const corePerimeter = [];
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        corePerimeter.push({
            lx: Math.cos(a) * 14 * scale,
            ly: 4 * scale + Math.sin(a) * 14 * scale,
            lz: Math.sin(a) * 10 * scale
        });
    }

    headItems.push({
        type: "budCore",
        domePerimeter: corePerimeter,
        apex: { lx: 0, ly: -6 * scale, lz: 6 * scale },
        sortZ: 0
    });

    // 12 pointed, overlapping dark-emerald sepals/bracts (#164a1c to #2d7a32)
    const bractCount = 12;
    for (let b = 0; b < bractCount; b++) {
        const layer = b % 2;
        const angle = (b / bractCount) * Math.PI * 2 + layer * 0.24;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const len = (48 + (b % 3) * 7) * scale;
        const wid = 13.5 * scale;

        const sampleBract = (rawU, vSide) => {
            const u = clamp(rawU, 0, 1);
            const sinU = Math.max(0, Math.sin(u * Math.PI));
            const flareR = 10 * scale + Math.sin(u * Math.PI * 0.55) * 14 * scale + Math.pow(u, 1.8) * 18 * scale + layer * 4 * scale;
            const widthProfile = Math.pow(sinU, 0.55) * (1 - u * 0.55);
            const spread = vSide * wid * widthProfile;
            return {
                lx: cosA * flareR - sinA * spread,
                ly: 20 * scale - u * len,
                lz: sinA * flareR + cosA * spread
            };
        };

        const contour = [];
        for (let i = 0; i <= 8; i++) contour.push(sampleBract(i / 8, 1));
        for (let i = 8; i >= 0; i--) contour.push(sampleBract(i / 8, -1));

        const microStrokes = [];
        for (let k = 0; k < 26; k++) {
            const u = Math.random() * 0.88;
            const v = (Math.random() - 0.5) * 1.5;
            const pt = sampleBract(u, v);
            const pt2 = sampleBract(Math.min(1, u + 0.1), v);
            microStrokes.push({
                lx: pt.lx,
                ly: pt.ly,
                lz: pt.lz + 0.4 * scale,
                lx2: pt2.lx,
                ly2: pt2.ly,
                lz2: pt2.lz + 0.4 * scale,
                color: `rgba(${Math.floor(lerp(30, 88, u))}, ${Math.floor(lerp(98, 175, u))}, ${Math.floor(lerp(32, 68, u))}, 0.8)`,
                lineWidth: 0.9 * scale
            });
        }

        headItems.push({
            type: "budBract",
            contour,
            basePt: sampleBract(0, 0),
            tipPt: sampleBract(1, 0),
            midPt: sampleBract(0.45, 0),
            microStrokes,
            sortZ: 0
        });
    }

    const stem = buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, 0.82);
    flowers.push({
        cx,
        cy,
        cz,
        scale,
        tiltX,
        tiltY,
        phase,
        isBackTurned: false,
        headItems,
        calyxItems: [],
        receptacle: null,
        stem
    });
}

function initScene() {
    flowers.length = 0;
    backgroundLeaves.length = 0;
    const s = Math.min(W, H) / 750;

    // Reference-matched 5-element bouquet composition
    createSunflower(W * 0.39, H * 0.25, 26, 1.22 * s, 0.14, 0.28, 0.0, -14, false);  // 1. Top-left hero bloom
    createSunflower(W * 0.67, H * 0.42, 12, 1.00 * s, 0.08, -0.32, 1.5, 10, false);  // 2. Mid-right bloom
    createSunflower(W * 0.34, H * 0.56, 16, 0.80 * s, -0.14, 0.38, 3.0, -16, false); // 3. Lower-left bloom
    createSunflower(W * 0.67, H * 0.62, -6, 0.76 * s, 0.22, 2.45, 4.2, 14, true);    // 4. Lower-right back-turned bloom
    createSunflowerBud(W * 0.61, H * 0.12, -20, 0.78 * s, 0.12, -0.18, 2.2, 4);      // 5. Top-center-right spiky unopened bud

    flowers.sort((a, b) => a.cz - b.cz);

    // Lush solid-core emerald leaves (strictly behind all flower heads)
    backgroundLeaves.push(
        createEmeraldLeaf(W * 0.49, H * 0.52, s, -2.02, 138 * s, 50 * s, true, 0.8, 0.52)
    );
    backgroundLeaves.push(
        createEmeraldLeaf(W * 0.47, H * 0.76, s, -2.52, 88 * s, 28 * s, false, 2.1, 0.76)
    );
    backgroundLeaves.push(
        createEmeraldLeaf(W * 0.55, H * 0.79, s, -0.58, 86 * s, 27 * s, false, 3.4, 0.80)
    );

    initShimmerThreads();
}

// Smooth pointer / touch tracking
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

/**
 * Draw a 3D-projected petal, sepal, or bud bract with safe gradient fill and hairline strokes.
 */
function drawHeadSurface(item, headX, headY, tiltX, tiltY, tiltZ) {
    const rotBase = rotate3D(item.basePt, tiltX, tiltY, tiltZ);
    const rotTip = rotate3D(item.tipPt, tiltX, tiltY, tiltZ);

    const bx = headX + rotBase.x;
    const by = headY + rotBase.y;
    const tx = headX + rotTip.x;
    const ty = headY + rotTip.y;

    const grad = safeLinearGradient(bx, by, tx, ty);
    if (item.type === "petal") {
        grad.addColorStop(0, "#8a4208");
        grad.addColorStop(0.45, "#e6a419");
        grad.addColorStop(1, "#f9cf45");
    } else if (item.type === "budBract") {
        grad.addColorStop(0, "#164a1c");
        grad.addColorStop(0.55, "#1f5f26");
        grad.addColorStop(1, "#2d7a32");
    } else {
        grad.addColorStop(0, "#123f17");
        grad.addColorStop(0.6, "#1b5621");
        grad.addColorStop(1, "#2d7a32");
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let c = 0; c < item.contour.length; c++) {
        const rp = rotate3D(item.contour[c], tiltX, tiltY, tiltZ);
        if (c === 0) ctx.moveTo(headX + rp.x, headY + rp.y);
        else ctx.lineTo(headX + rp.x, headY + rp.y);
    }
    ctx.closePath();
    ctx.fill();

    for (let k = 0; k < item.microStrokes.length; k++) {
        const ms = item.microStrokes[k];
        const r1 = rotate3D({ x: ms.lx, y: ms.ly, z: ms.lz }, tiltX, tiltY, tiltZ);
        const r2 = rotate3D({ x: ms.lx2, y: ms.ly2, z: ms.lz2 }, tiltX, tiltY, tiltZ);
        ctx.strokeStyle = ms.color;
        ctx.lineWidth = ms.lineWidth;
        ctx.beginPath();
        ctx.moveTo(headX + r1.x, headY + r1.y);
        ctx.lineTo(headX + r2.x, headY + r2.y);
        ctx.stroke();
    }
}

/**
 * Draw the 3-tone velvety center disk (#1b0b03 dome + 500 golden-angle phyllotaxis dots).
 */
function drawReceptacle(item, headX, headY, tiltX, tiltY, tiltZ, scale) {
    ctx.fillStyle = "#1b0b03";
    ctx.beginPath();
    for (let p = 0; p < item.domePerimeter.length; p++) {
        const rp = rotate3D(item.domePerimeter[p], tiltX, tiltY, tiltZ);
        if (p === 0) ctx.moveTo(headX + rp.x, headY + rp.y);
        else ctx.lineTo(headX + rp.x, headY + rp.y);
    }
    ctx.closePath();
    ctx.fill();

    if (!item.seedDots) return;

    const dots = item.seedDots;
    const projectedDots = [];
    for (let d = 0; d < dots.length; d++) {
        const dot = dots[d];
        const rd = rotate3D({ x: dot.lx, y: dot.ly, z: dot.lz }, tiltX, tiltY, tiltZ);
        if (rd.z < -6 * scale) continue;
        let vx = 0;
        let vy = 0;
        if (dot.isStamen) {
            const rv = rotate3D({ x: dot.lvx, y: dot.lvy, z: dot.lvz }, tiltX, tiltY, tiltZ);
            vx = rv.x;
            vy = rv.y;
        }
        projectedDots.push({ dot, rx: rd.x, ry: rd.y, rz: rd.z, vx, vy });
    }
    projectedDots.sort((a, b) => a.rz - b.rz);

    const depthScale = 20 * scale;
    for (let d = 0; d < projectedDots.length; d++) {
        const pd = projectedDots[d];
        const shade = clamp(0.45 + (pd.rz / depthScale + 0.4) * 0.6, 0.38, 1.0);
        const r = Math.floor(pd.dot.rCol * shade);
        const g = Math.floor(pd.dot.gCol * shade);
        const b = Math.floor(pd.dot.bCol * shade);
        const fill = `rgba(${r}, ${g}, ${b}, 0.94)`;

        const dx = headX + pd.rx;
        const dy = headY + pd.ry;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(dx, dy, pd.dot.size, 0, Math.PI * 2);
        ctx.fill();

        if (pd.dot.isStamen) {
            ctx.strokeStyle = fill;
            ctx.lineWidth = 0.65 * scale;
            ctx.beginPath();
            ctx.moveTo(dx, dy);
            ctx.lineTo(dx + pd.vx * 0.65, dy + pd.vy * 0.65);
            ctx.stroke();
        }
    }
}

// Animation Loop
let time = 0;
function animate() {
    time += 0.015;
    pointer.x = lerp(pointer.x, targetPointer.x, 0.06);
    pointer.y = lerp(pointer.y, targetPointer.y, 0.06);

    ctx.fillStyle = "rgba(5, 5, 5, 0.35)"; // Subtle motion trail
    ctx.fillRect(0, 0, W, H);

    // 0. Subtle horizontal silk shimmer lines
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

    const frameStates = flowers.map((flower) => {
        const depthFactor = 1 + flower.cz * 0.02;
        const cursorShiftX = pointer.x * 15 * flower.scale * depthFactor;
        const cursorShiftY = pointer.y * 11 * flower.scale * depthFactor;
        const cursorTiltX = -pointer.y * 0.20 * depthFactor;
        const cursorTiltY = pointer.x * 0.24 * depthFactor;

        return {
            flower,
            swayX:
                Math.sin(time + flower.phase) * 8 * flower.scale +
                Math.sin(time * 0.45 + flower.phase * 0.7) * 2.5 * flower.scale +
                cursorShiftX,
            swayY: Math.cos(time * 0.8 + flower.phase) * 3.5 * flower.scale + cursorShiftY,
            tiltX: flower.tiltX + Math.cos(time * 0.7 + flower.phase) * 0.035 + cursorTiltX,
            tiltY: flower.tiltY + Math.sin(time + flower.phase) * 0.06 + cursorTiltY,
            tiltZ: Math.sin(time * 0.6 + flower.phase) * 0.025
        };
    });

    // =========================================================================
    // PASS 1: Render ALL Stems & Solid-Core Emerald Leaves (Strictly behind heads)
    // =========================================================================
    for (let f = 0; f < frameStates.length; f++) {
        const { flower, swayX, swayY } = frameStates[f];
        const stem = flower.stem;

        ctx.strokeStyle = "#143d19";
        ctx.lineWidth = stem.stemWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (let i = 0; i < stem.spinePoints.length; i++) {
            const sp = stem.spinePoints[i];
            const flex = Math.pow(1 - sp.t, 1.35);
            const sx = sp.x + flex * swayX;
            const sy = sp.y + flex * swayY;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        for (let i = 0; i < stem.stemStrokes.length; i++) {
            const st = stem.stemStrokes[i];
            const flex = Math.pow(1 - st.t, 1.35);
            const sx = st.x + flex * swayX;
            const sy = st.y + flex * swayY;
            ctx.strokeStyle = st.color;
            ctx.lineWidth = st.size;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + st.vx, sy + st.vy);
            ctx.stroke();
        }
    }

    const leafSwayX = Math.sin(time + 0.8) * 5 * (Math.min(W, H) / 750) + pointer.x * 8;
    const leafSwayY = Math.cos(time * 0.8 + 0.8) * 2.5 * (Math.min(W, H) / 750) + pointer.y * 6;

    for (let l = 0; l < backgroundLeaves.length; l++) {
        const leaf = backgroundLeaves[l];
        const flex = Math.pow(1 - leaf.stemT, 1.2);
        const dx = flex * leafSwayX + Math.sin(time * 1.1 + leaf.phase) * 2.5 * leaf.scale;
        const dy = flex * leafSwayY + Math.cos(time * 0.9 + leaf.phase) * 1.5 * leaf.scale;

        const grad = safeLinearGradient(
            leaf.anchorX + dx,
            leaf.anchorY + dy,
            leaf.tipX + dx,
            leaf.tipY + dy
        );
        grad.addColorStop(0, "#0d3b14");
        grad.addColorStop(0.55, "#154c1c");
        grad.addColorStop(1, "#1e5e22");

        ctx.fillStyle = grad;
        ctx.beginPath();
        for (let i = 0; i < leaf.outline.length; i++) {
            const pt = leaf.outline[i];
            if (i === 0) ctx.moveTo(pt.x + dx, pt.y + dy);
            else ctx.lineTo(pt.x + dx, pt.y + dy);
        }
        ctx.closePath();
        ctx.fill();

        for (let i = 0; i < leaf.strokes.length; i++) {
            const st = leaf.strokes[i];
            ctx.strokeStyle = st.color;
            ctx.lineWidth = st.lineWidth;
            ctx.beginPath();
            ctx.moveTo(st.x + dx, st.y + dy);
            ctx.lineTo(st.x + dx + st.vx, st.y + dy + st.vy);
            ctx.stroke();
        }
    }

    // =========================================================================
    // PASS 2: Render All Flower Heads (Z-sorted back-to-front by cz & rz)
    // =========================================================================
    for (let f = 0; f < frameStates.length; f++) {
        const { flower, swayX, swayY, tiltX, tiltY, tiltZ } = frameStates[f];
        const headX = flower.cx + swayX;
        const headY = flower.cy + swayY;
        const items = flower.headItems;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type === "receptacle" || item.type === "budCore") {
                const rotApex = rotate3D(item.apex, tiltX, tiltY, tiltZ);
                item.sortZ = rotApex.z * 0.5;
            } else {
                const rotMid = rotate3D(item.midPt, tiltX, tiltY, tiltZ);
                item.sortZ = rotMid.z;
            }
        }
        items.sort((a, b) => a.sortZ - b.sortZ);

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type === "petal" || item.type === "sepal" || item.type === "budBract") {
                drawHeadSurface(item, headX, headY, tiltX, tiltY, tiltZ);
            } else if (item.type === "budCore") {
                const grad = safeLinearGradient(headX, headY + 12 * flower.scale, headX, headY - 14 * flower.scale);
                grad.addColorStop(0, "#143d19");
                grad.addColorStop(0.7, "#24662a");
                grad.addColorStop(1, "#c98a18");
                ctx.fillStyle = grad;
                ctx.beginPath();
                for (let p = 0; p < item.domePerimeter.length; p++) {
                    const rp = rotate3D(item.domePerimeter[p], tiltX, tiltY, tiltZ);
                    if (p === 0) ctx.moveTo(headX + rp.x, headY + rp.y);
                    else ctx.lineTo(headX + rp.x, headY + rp.y);
                }
                ctx.closePath();
                ctx.fill();
            } else if (item.type === "receptacle") {
                drawReceptacle(item, headX, headY, tiltX, tiltY, tiltZ, flower.scale);
            }
        }

        // Back-turned flower: draw sculpted green 3D sepal cup (calyx) + neck cleanly on top of petals
        if (flower.isBackTurned) {
            if (flower.receptacle) {
                ctx.fillStyle = "#143d19";
                ctx.beginPath();
                for (let p = 0; p < flower.receptacle.domePerimeter.length; p++) {
                    const rp = rotate3D(flower.receptacle.domePerimeter[p], tiltX, tiltY, tiltZ);
                    if (p === 0) ctx.moveTo(headX + rp.x, headY + rp.y);
                    else ctx.lineTo(headX + rp.x, headY + rp.y);
                }
                ctx.closePath();
                ctx.fill();
            }

            const calyx = flower.calyxItems;
            for (let c = 0; c < calyx.length; c++) {
                calyx[c].sortZ = rotate3D(calyx[c].midPt, tiltX, tiltY, tiltZ).z;
            }
            calyx.sort((a, b) => a.sortZ - b.sortZ);
            for (let c = 0; c < calyx.length; c++) {
                drawHeadSurface(calyx[c], headX, headY, tiltX, tiltY, tiltZ);
            }

            // Curved green stem neck attaching into the center of the calyx
            const neckTop = flower.stem.spinePoints[0];
            const neckNext = flower.stem.spinePoints[2];
            ctx.strokeStyle = "#1b5621";
            ctx.lineWidth = flower.stem.stemWidth * 1.15;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(headX, headY + 4 * flower.scale);
            ctx.quadraticCurveTo(
                headX + 2 * flower.scale,
                headY + 18 * flower.scale,
                neckNext.x + swayX * 0.92,
                neckNext.y + swayY * 0.92
            );
            ctx.stroke();
        }
    }

    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
