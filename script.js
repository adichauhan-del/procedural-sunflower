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
const flowers = [];
const backgroundLeaves = [];
const shimmerThreads = [];

/**
 * Subtle horizontal silk shimmer threads in the dark #050505 background.
 */
function initShimmerThreads() {
    shimmerThreads.length = 0;
    for (let i = 0; i < 32; i++) {
        shimmerThreads.push({
            x: Math.random() * W,
            y: Math.random() * H,
            len: 90 + Math.random() * 210,
            speed: (0.16 + Math.random() * 0.3) * (Math.random() > 0.5 ? 1 : -1),
            alpha: 0.035 + Math.random() * 0.04,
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

    // Fine fuzzy micro-strokes along the stem surface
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

    // Right side from base to tip
    for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        let w;
        if (heartShaped) {
            // Broad heart-shaped lobe near base, tapering to pointed tip
            w = Math.sin(Math.pow(u, 0.52) * Math.PI) * (1.15 - u * 0.35) * width;
        } else {
            w = Math.sin(Math.pow(u, 0.65) * Math.PI) * (1 - u * 0.25) * width;
        }
        const lx = u * length;
        const ly = w;
        outline.push({
            x: anchorX + cosA * lx - sinA * ly,
            y: anchorY + sinA * lx + cosA * ly
        });
    }
    // Left side from tip back to base
    for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        let w;
        if (heartShaped) {
            w = Math.sin(Math.pow(u, 0.52) * Math.PI) * (1.15 - u * 0.35) * width;
        } else {
            w = Math.sin(Math.pow(u, 0.65) * Math.PI) * (1 - u * 0.25) * width;
        }
        const lx = u * length;
        const ly = -w;
        outline.push({
            x: anchorX + cosA * lx - sinA * ly,
            y: anchorY + sinA * lx + cosA * ly
        });
    }

    // Glowing green vein & surface micro-strokes
    const strokes = [];
    const veinCount = heartShaped ? 18 : 12;
    for (let v = 0; v < veinCount; v++) {
        const side = v % 2 === 0 ? 1 : -1;
        const uBase = 0.1 + (v / veinCount) * 0.72;
        const wMax = (heartShaped ? Math.sin(Math.pow(uBase, 0.52) * Math.PI) * (1.15 - uBase * 0.35) : Math.sin(Math.pow(uBase, 0.65) * Math.PI) * (1 - uBase * 0.25)) * width;

        for (let k = 0; k < 6; k++) {
            const frac = k / 6;
            const u = uBase + frac * 0.16;
            const ly = side * frac * wMax * 0.92;
            const lx = u * length;
            const px = anchorX + cosA * lx - sinA * ly;
            const py = anchorY + sinA * lx + cosA * ly;

            const vx = cosA * 3.5 * scale - sinA * side * 2.5 * scale;
            const vy = sinA * 3.5 * scale + cosA * side * 2.5 * scale;

            strokes.push({
                x: px,
                y: py,
                vx,
                vy,
                color: `rgba(${Math.floor(lerp(42, 92, frac))}, ${Math.floor(lerp(115, 178, frac))}, ${Math.floor(lerp(35, 68, frac))}, 0.55)`,
                lineWidth: 0.9 * scale
            });
        }
    }

    // Center midrib vein strokes
    for (let m = 0; m < 18; m++) {
        const u = m / 18;
        const px = anchorX + cosA * u * length;
        const py = anchorY + sinA * u * length;
        strokes.push({
            x: px,
            y: py,
            vx: cosA * 5 * scale,
            vy: sinA * 5 * scale,
            color: "rgba(95, 172, 65, 0.65)",
            lineWidth: 1.2 * scale
        });
    }

    // Surface fuzzy micro-dots/strokes
    const fuzzCount = heartShaped ? 130 : 75;
    for (let f = 0; f < fuzzCount; f++) {
        const u = Math.pow(Math.random(), 0.85);
        const side = (Math.random() - 0.5) * 2;
        const wMax = (heartShaped ? Math.sin(Math.pow(u, 0.52) * Math.PI) * (1.15 - u * 0.35) : Math.sin(Math.pow(u, 0.65) * Math.PI) * (1 - u * 0.25)) * width;
        const lx = u * length;
        const ly = side * wMax * 0.95;

        const px = anchorX + cosA * lx - sinA * ly;
        const py = anchorY + sinA * lx + cosA * ly;
        const isRim = Math.abs(side) > 0.84;

        strokes.push({
            x: px,
            y: py,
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
 * Create a single painterly petal (opaque gradient fill + 90 directional micro-strokes + fuzzy cream rim).
 */
function buildPainterlyPetal(baseAngle, petalLen, petalWidth, zBase, scale, isInner) {
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);

    // Slight natural ruffle at the tip
    const rufflePhase = Math.random() * Math.PI * 2;
    const tipCurlZ = zBase - (10 + Math.random() * 8) * scale;

    // 1. Build 3D perimeter contour for opaque solid base fill
    const contour = [];
    const steps = 9;
    const samplePoint = (u, vSide) => {
        // Rounded, slightly ruffled petal silhouette (never a sharp triangle)
        const ruffle = u > 0.72 ? Math.sin(u * 18 + rufflePhase) * 1.1 * scale : 0;
        const widthProfile = Math.pow(Math.sin(u * Math.PI), 0.5) * (0.55 + 0.45 * Math.sin(u * Math.PI * 0.82));
        const localR = 28 * scale + u * petalLen;
        const localSpread = vSide * petalWidth * widthProfile + ruffle;
        const curlZ = zBase + Math.sin(u * Math.PI * 0.65) * 6 * scale - Math.pow(u, 1.75) * 14 * scale;
        return {
            lx: cosA * localR - sinA * localSpread,
            ly: sinA * localR + cosA * localSpread,
            lz: curlZ
        };
    };

    for (let i = 0; i <= steps; i++) contour.push(samplePoint(i / steps, 1));
    // Rounded tip arc
    contour.push(samplePoint(1.0, 0.42));
    contour.push(samplePoint(1.015, 0.0));
    contour.push(samplePoint(1.0, -0.42));
    for (let i = steps; i >= 0; i--) contour.push(samplePoint(i / steps, -1));

    const basePt = samplePoint(0.0, 0.0);
    const tipPt = samplePoint(1.0, 0.0);
    const midPt = samplePoint(0.52, 0.0);

    // 2. Dense directional micro-strokes (80-110 per petal) + fuzzy cream-white rim highlight
    const microStrokes = [];
    const strokeCount = 92;
    for (let k = 0; k < strokeCount; k++) {
        const u = Math.pow(Math.random(), 0.9);
        const v = (Math.random() - 0.5) * 2;
        const absV = Math.abs(v);
        const isRim = absV > 0.82 || u > 0.9;

        const pt = samplePoint(u, v * 0.96);
        const ptNext = samplePoint(Math.min(1.02, u + 0.045 + Math.random() * 0.03), v * 0.96);

        let color;
        let lineWidth;
        if (isRim) {
            color = `rgba(255, 246, 198, ${(0.38 + Math.random() * 0.35).toFixed(2)})`;
            lineWidth = (0.7 + Math.random() * 0.5) * scale;
        } else if (u < 0.26) {
            // Deep burnt-amber shading near base
            const r = Math.floor(lerp(145, 215, u / 0.26));
            const g = Math.floor(lerp(68, 128, u / 0.26));
            const b = Math.floor(lerp(8, 18, u / 0.26));
            color = `rgba(${r}, ${g}, ${b}, ${(0.55 + Math.random() * 0.3).toFixed(2)})`;
            lineWidth = (0.85 + Math.random() * 0.6) * scale;
        } else {
            // Luminous golden-yellow & warm yellow micro-strokes
            const tCol = (u - 0.26) / 0.74;
            const r = Math.floor(lerp(236, 255, tCol));
            const g = Math.floor(lerp(168, 224, tCol) - absV * 14);
            const b = Math.floor(lerp(22, 92, tCol));
            color = `rgba(${r}, ${g}, ${b}, ${(0.48 + Math.random() * 0.36).toFixed(2)})`;
            lineWidth = (0.75 + Math.random() * 0.65) * scale;
        }

        microStrokes.push({
            lx: pt.lx,
            ly: pt.ly,
            lz: pt.lz + 0.5 * scale,
            lx2: ptNext.lx,
            ly2: ptNext.ly,
            lz2: ptNext.lz + 0.5 * scale,
            hasDot: Math.random() > 0.55,
            dotSize: (0.65 + Math.random() * 0.65) * scale,
            color,
            lineWidth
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
        tipCurlZ,
        sortZ: 0
    };
}

/**
 * Create a green sepal leaf for the calyx cup behind the flower head.
 */
function buildSepal(baseAngle, sepalLen, sepalWidth, zOffset, scale) {
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);

    const samplePoint = (u, vSide) => {
        const widthProfile = Math.sin(Math.pow(u, 0.7) * Math.PI) * (1 - u * 0.3);
        const localR = 10 * scale + u * sepalLen;
        const localSpread = vSide * sepalWidth * widthProfile;
        // Cupped backward around the receptacle base
        const curlZ = zOffset - Math.sin(u * Math.PI * 0.65) * 12 * scale - u * 10 * scale;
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
    for (let k = 0; k < 24; k++) {
        const u = Math.random() * 0.92;
        const v = (Math.random() - 0.5) * 1.8;
        const pt = samplePoint(u, v);
        const pt2 = samplePoint(Math.min(1, u + 0.08), v);
        microStrokes.push({
            lx: pt.lx,
            ly: pt.ly,
            lz: pt.lz,
            lx2: pt2.lx,
            ly2: pt2.ly,
            lz2: pt2.lz,
            color: `rgba(${Math.floor(lerp(32, 76, u))}, ${Math.floor(lerp(88, 146, u))}, ${Math.floor(lerp(24, 52, u))}, 0.72)`,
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
 * Build a full blooming sunflower with opaque painterly petals, 680-dot velvety 3D dome,
 * green sepal calyx cup, and converging green stem.
 */
function createSunflower(cx, cy, cz, scale, tiltX, tiltY, phase, bundleOffsetX = 0) {
    const headItems = [];
    const diskRadius = 36 * scale;

    // 1. 22 Outer Petals + 20 Inner Staggered Petals (opaque fill + dense micro-strokes)
    const outerCount = 22;
    for (let p = 0; p < outerCount; p++) {
        const angle = (p / outerCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.07;
        const len = (72 + (Math.random() - 0.5) * 14) * scale;
        const wid = (18 + (Math.random() - 0.5) * 3.5) * scale;
        headItems.push(buildPainterlyPetal(angle, len, wid, -5 * scale, scale, false));
    }

    const innerCount = 20;
    for (let p = 0; p < innerCount; p++) {
        const angle = (p / innerCount) * Math.PI * 2 + Math.PI / innerCount + (Math.random() - 0.5) * 0.07;
        const len = (62 + (Math.random() - 0.5) * 12) * scale;
        const wid = (16.5 + (Math.random() - 0.5) * 3) * scale;
        headItems.push(buildPainterlyPetal(angle, len, wid, 2 * scale, scale, true));
    }

    // 2. Sculpted Green Sepal Cup (Calyx) behind the receptacle
    const sepalCount = 16;
    for (let s = 0; s < sepalCount; s++) {
        const layer = s % 2;
        const angle = (s / sepalCount) * Math.PI * 2 + layer * 0.18;
        const len = (40 + layer * 8) * scale;
        const wid = 13 * scale;
        headItems.push(buildSepal(angle, len, wid, (-10 - layer * 4) * scale, scale));
    }

    // 3. Velvety 3D Seed Receptacle (Opaque #1a0b03 dome + 680 phyllotaxis micro-dots)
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
    const seedCount = 680;
    for (let i = 0; i < seedCount; i++) {
        const rNorm = Math.sqrt(i / seedCount);
        const r = rNorm * diskRadius;
        const theta = i * GOLDEN_ANGLE;
        const domeZ = Math.cos(rNorm * (Math.PI / 2)) * 21 * scale;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        const jitter = (Math.random() - 0.5) * 12;

        let rCol, gCol, bCol, size, isStamen = false;

        // Irregular cluster of bright golden-yellow stamens in center (r < 0.18)
        const eyeBoundary = 0.18 + Math.sin(theta * 3) * 0.03;
        if (rNorm < eyeBoundary) {
            rCol = clamp(Math.floor(248 + jitter * 0.4), 0, 255);
            gCol = clamp(Math.floor(204 + jitter * 0.5), 0, 255);
            bCol = clamp(Math.floor(54 + jitter * 0.4), 0, 255);
            size = (1.1 + Math.random() * 0.75) * scale;
            isStamen = true;
        } else if (rNorm <= 0.76) {
            // Deep velvety dark-brown middle ring (0.18 - 0.76)
            const midMix = smoothstep(0.18, 0.76, rNorm);
            rCol = clamp(Math.floor(lerp(24, 58, midMix) + jitter * 0.5), 0, 255);
            gCol = clamp(Math.floor(lerp(10, 24, midMix) + jitter * 0.3), 0, 255);
            bCol = clamp(Math.floor(lerp(4, 9, midMix) + jitter * 0.2), 0, 255);
            size = (1.15 + Math.random() * 0.85) * scale;
        } else {
            // Warm rust-orange ring of tiny fuzzy florets around outer edge (0.76 - 1.0)
            const rimMix = smoothstep(0.76, 1.0, rNorm);
            rCol = clamp(Math.floor(lerp(168, 232, rimMix) + jitter), 0, 255);
            gCol = clamp(Math.floor(lerp(76, 134, rimMix) + jitter * 0.6), 0, 255);
            bCol = clamp(Math.floor(lerp(12, 26, rimMix) + jitter * 0.2), 0, 255);
            size = (1.05 + Math.random() * 0.8) * scale;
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

    headItems.push({
        type: "receptacle",
        domePerimeter,
        apex: { lx: 0, ly: 0, lz: 16 * scale },
        seedDots,
        diskRadius,
        sortZ: 0
    });

    const stem = buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, 1.0);

    flowers.push({
        cx,
        cy,
        cz,
        scale,
        tiltX,
        tiltY,
        phase,
        headItems,
        stem
    });
}

/**
 * Top-center spiky unopened sunflower bud with long, pointed, crown-like dark-green bracts.
 */
function createSunflowerBud(cx, cy, cz, scale, tiltX, tiltY, phase, bundleOffsetX = 0) {
    const headItems = [];

    // Opaque dark-emerald core + subtle golden crown
    const corePerimeter = [];
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        corePerimeter.push({
            lx: Math.cos(a) * 16 * scale,
            ly: -4 * scale + Math.sin(a) * 14 * scale,
            lz: Math.sin(a) * 12 * scale
        });
    }

    const coreDots = [];
    for (let i = 0; i < 75; i++) {
        const theta = i * GOLDEN_ANGLE;
        const r = Math.sqrt(i / 75) * 11 * scale;
        coreDots.push({
            lx: Math.cos(theta) * r,
            ly: -14 * scale + Math.random() * 6 * scale,
            lz: Math.sin(theta) * r,
            lvx: 0,
            lvy: 0,
            lvz: 0,
            rCol: 225,
            gCol: 165,
            bCol: 36,
            size: (0.95 + Math.random() * 0.6) * scale,
            isStamen: false
        });
    }

    headItems.push({
        type: "receptacle",
        domePerimeter: corePerimeter,
        apex: { lx: 0, ly: -8 * scale, lz: 10 * scale },
        seedDots: coreDots,
        diskRadius: 16 * scale,
        sortZ: 0
    });

    // Long, pointed, crown-like dark-green bracts flaring outward
    const bractCount = 14;
    for (let b = 0; b < bractCount; b++) {
        const layer = b % 2;
        const angle = (b / bractCount) * Math.PI * 2 + layer * 0.22;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const len = (42 + (b % 3) * 6) * scale;
        const wid = 8.5 * scale;

        const sampleBract = (u, vSide) => {
            // Cup inward at base, flare outward into sharp spiky points at tips
            const flareR = 13 * scale + Math.pow(u, 1.45) * 24 * scale + layer * 5 * scale;
            const widthProfile = Math.sin(Math.pow(u, 0.55) * Math.PI) * (1 - u * 0.65);
            const spread = vSide * wid * widthProfile;
            return {
                lx: cosA * flareR - sinA * spread,
                ly: 12 * scale - u * len,
                lz: sinA * flareR + cosA * spread
            };
        };

        const contour = [];
        for (let i = 0; i <= 7; i++) contour.push(sampleBract(i / 7, 1));
        for (let i = 7; i >= 0; i--) contour.push(sampleBract(i / 7, -1));

        const microStrokes = [];
        for (let k = 0; k < 28; k++) {
            const u = Math.random() * 0.9;
            const v = (Math.random() - 0.5) * 1.6;
            const pt = sampleBract(u, v);
            const pt2 = sampleBract(Math.min(1, u + 0.08), v);
            microStrokes.push({
                lx: pt.lx,
                ly: pt.ly,
                lz: pt.lz,
                lx2: pt2.lx,
                ly2: pt2.ly,
                lz2: pt2.lz,
                color: `rgba(${Math.floor(lerp(22, 68, u))}, ${Math.floor(lerp(68, 134, u))}, ${Math.floor(lerp(20, 48, u))}, 0.78)`,
                lineWidth: 0.85 * scale
            });
        }

        headItems.push({
            type: "sepal",
            contour,
            basePt: sampleBract(0, 0),
            tipPt: sampleBract(1, 0),
            midPt: sampleBract(0.5, 0),
            microStrokes,
            sortZ: 0
        });
    }

    const stem = buildConvergingStem(cx, cy, cz, scale, bundleOffsetX, 0.75);
    flowers.push({
        cx,
        cy,
        cz,
        scale,
        tiltX,
        tiltY,
        phase,
        headItems,
        stem
    });
}

function initScene() {
    flowers.length = 0;
    backgroundLeaves.length = 0;
    const s = Math.min(W, H) / 750;

    // Tight, overlapping center-clustered 5-element bouquet composition
    createSunflower(W * 0.40, H * 0.28, 25, 1.12 * s, 0.14, 0.32, 0.0, -14);  // 1. Top-left hero bloom
    createSunflower(W * 0.62, H * 0.43, 10, 0.95 * s, 0.08, -0.38, 1.5, 10);  // 2. Mid-right bloom
    createSunflower(W * 0.38, H * 0.63, 16, 0.78 * s, -0.18, 0.42, 3.0, -16); // 3. Lower-left bloom
    createSunflower(W * 0.62, H * 0.66, -8, 0.76 * s, 0.20, 2.45, 4.2, 14);   // 4. Lower-right back-turned bloom
    createSunflowerBud(W * 0.53, H * 0.13, -20, 0.75 * s, 0.10, -0.15, 2.2, 2); // 5. Top-center spiky unopened bud

    // Sort flowers back-to-front by cz
    flowers.sort((a, b) => a.cz - b.cz);

    // Lush solid-core emerald leaves (strictly behind all flower heads)
    // 1. Large, broad, heart-shaped dark-emerald leaf tucked in the center gap
    backgroundLeaves.push(
        createEmeraldLeaf(W * 0.50, H * 0.55, s, -2.05, 145 * s, 54 * s, true, 0.8, 0.52)
    );
    // 2. Two smaller side leaves along the lower stem bundle
    backgroundLeaves.push(
        createEmeraldLeaf(W * 0.48, H * 0.78, s, -2.55, 92 * s, 30 * s, false, 2.1, 0.76)
    );
    backgroundLeaves.push(
        createEmeraldLeaf(W * 0.55, H * 0.81, s, -0.58, 88 * s, 28 * s, false, 3.4, 0.80)
    );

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

    // 0. Subtle horizontal silk shimmer lines behind everything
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

    // Precompute sway & tilt per flower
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

        // Solid dark-green stem core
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

        // Fuzzy green micro-strokes along stem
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

    // Lush solid-core emerald leaves (center heart leaf + side bundle leaves)
    const leafSwayX = Math.sin(time + 0.8) * 5 * (Math.min(W, H) / 750) + pointer.x * 8;
    const leafSwayY = Math.cos(time * 0.8 + 0.8) * 2.5 * (Math.min(W, H) / 750) + pointer.y * 6;

    for (let l = 0; l < backgroundLeaves.length; l++) {
        const leaf = backgroundLeaves[l];
        const flex = Math.pow(1 - leaf.stemT, 1.2);
        const dx = flex * leafSwayX + Math.sin(time * 1.1 + leaf.phase) * 2.5 * leaf.scale;
        const dy = flex * leafSwayY + Math.cos(time * 0.9 + leaf.phase) * 1.5 * leaf.scale;

        const grad = ctx.createLinearGradient(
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

        // Glowing green vein & surface strokes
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

        // Compute sortZ for every petal, sepal, and receptacle in 3D
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type === "receptacle") {
                const rotApex = rotate3D(item.apex, tiltX, tiltY, tiltZ);
                item.sortZ = rotApex.z * 0.5;
            } else {
                const rotMid = rotate3D(item.midPt, tiltX, tiltY, tiltZ);
                item.sortZ = rotMid.z;
            }
        }
        items.sort((a, b) => a.sortZ - b.sortZ);

        // Draw each 3D-sorted head element
        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            if (item.type === "petal" || item.type === "sepal") {
                const rotBase = rotate3D(item.basePt, tiltX, tiltY, tiltZ);
                const rotTip = rotate3D(item.tipPt, tiltX, tiltY, tiltZ);

                const bx = headX + rotBase.x;
                const by = headY + rotBase.y;
                const tx = headX + rotTip.x;
                const ty = headY + rotTip.y;

                const grad = ctx.createLinearGradient(bx, by, tx, ty);
                if (item.type === "petal") {
                    grad.addColorStop(0, "#7a3b06");
                    grad.addColorStop(0.28, "#c26c0c");
                    grad.addColorStop(0.62, "#e8a818");
                    grad.addColorStop(1, "#fbd148");
                } else {
                    grad.addColorStop(0, "#0b2e11");
                    grad.addColorStop(0.6, "#164d1d");
                    grad.addColorStop(1, "#276e2b");
                }

                // Opaque filled body
                ctx.fillStyle = grad;
                ctx.beginPath();
                for (let c = 0; c < item.contour.length; c++) {
                    const rp = rotate3D(item.contour[c], tiltX, tiltY, tiltZ);
                    if (c === 0) ctx.moveTo(headX + rp.x, headY + rp.y);
                    else ctx.lineTo(headX + rp.x, headY + rp.y);
                }
                ctx.closePath();
                ctx.fill();

                // Dense directional micro-strokes over the petal/sepal surface
                for (let k = 0; k < item.microStrokes.length; k++) {
                    const ms = item.microStrokes[k];
                    const r1 = rotate3D({ x: ms.lx, y: ms.ly, z: ms.lz }, tiltX, tiltY, tiltZ);
                    const r2 = rotate3D({ x: ms.lx2, y: ms.ly2, z: ms.lz2 }, tiltX, tiltY, tiltZ);
                    const x1 = headX + r1.x;
                    const y1 = headY + r1.y;

                    ctx.strokeStyle = ms.color;
                    ctx.lineWidth = ms.lineWidth;
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(headX + r2.x, headY + r2.y);
                    ctx.stroke();

                    if (ms.hasDot) {
                        ctx.fillStyle = ms.color;
                        ctx.beginPath();
                        ctx.arc(x1, y1, ms.dotSize, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            } else if (item.type === "receptacle") {
                // Opaque dark-espresso 3D dome base (#1a0b03)
                ctx.fillStyle = "#1a0b03";
                ctx.beginPath();
                for (let p = 0; p < item.domePerimeter.length; p++) {
                    const rp = rotate3D(item.domePerimeter[p], tiltX, tiltY, tiltZ);
                    if (p === 0) ctx.moveTo(headX + rp.x, headY + rp.y);
                    else ctx.lineTo(headX + rp.x, headY + rp.y);
                }
                ctx.closePath();
                ctx.fill();

                // Project & Z-sort all 680+ phyllotaxis micro-dots on the dome
                const dots = item.seedDots;
                const projectedDots = [];
                for (let d = 0; d < dots.length; d++) {
                    const dot = dots[d];
                    const rd = rotate3D({ x: dot.lx, y: dot.ly, z: dot.lz }, tiltX, tiltY, tiltZ);
                    if (rd.z < -6 * flower.scale) continue; // Back-face cull far-side dots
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

                const depthScale = 22 * flower.scale;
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
                        ctx.lineWidth = 0.65 * flower.scale;
                        ctx.beginPath();
                        ctx.moveTo(dx, dy);
                        ctx.lineTo(dx + pd.vx * 0.65, dy + pd.vy * 0.65);
                        ctx.stroke();
                    }
                }
            }
        }
    }

    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
