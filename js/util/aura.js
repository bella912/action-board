import { loadImage, needsProxy } from './imageLoader.js'

// aura.js — extractPalette(img) -> "rgba(r, g, b, a)" | null
//
// Picks ONE glow color:
//  1. weight every pixel by how vivid it is (chroma), boosted toward the edges,
//     and down-weighted when very light or very dark (dark orange = brown)
//  2. group pixels into hue bins, then scale each bin's score by a hue preference
//     (blues/purples/pinks up, greens/yellows down but still possible if big)
//  3. greys / very light pixels never count while a vivid color has fair coverage;
//     if nothing vivid exists, fall back to the image's average tone
//  4. the highest-scoring bin wins
//  5. the winner is pulled in HSV space (lighter, saturation toward the middle)
//  6. opacity depends on how close the winner is to the average edge color

// ---- sampling + selection ----
const AURA_SIZE = 48;
const HUE_BINS = 24;              // 15° per bin
const EDGE_BOOST = 0.8;           // pixels at the border count up to 1.8x

const CHROMA_POWER = 3;           // higher = vividness matters more
const CHROMA_FLOOR = 0.10;
const MIN_CHROMA = 0.15;          // pixels below this are "grey-ish", not vivid
const MIN_BIN_CHROMA = 0.20;      // winning hue must be this colorful on average
const MIN_VIVID_COVERAGE = 0.04;  // "fair prominence": vivid pixels needed, as a share of the image

const LIGHT_PENALTY_START = 0.80; // lightness above this gets progressively down-weighted
const DARK_START = 0.45;          // lightness below this gets down-weighted
const DARK_FLOOR = 0.15;          // at/below this a pixel counts for ~nothing
const BROWN_EXTRA = 2;            // extra darkness penalty for oranges/yellows

const BG_UNIFORMITY = 0.12;
const BG_DISTANCE = 0.22;
const BG_WEIGHT = 0.05;
const NEUTRAL_FALLBACK = true;    // false = return null (card uses the default pink/amber)

// ---- color pull: where the picked color moves in HSV space ----
// Each is a fraction of the distance toward the target (0 = no change, 1 = fully set).
const VALUE_PULL = 0.35;          // toward V = VALUE_TARGET (up in the color picker)
const VALUE_TARGET = 1.0;
const SAT_PULL = 0.30;            // toward S = SAT_TARGET (horizontal middle of the picker)
const SAT_TARGET = 0.34;
const SAT_PULL_MIN_S = 0.08;      // below this the color is basically grey; don't invent a tint

// ---- opacity: driven by how close the picked color is to the edge pixels' average ----
const OPACITY_MIN = 0.6;         // opacity when the colors are far apart
const OPACITY_MAX = 1.0;          // opacity when they match
const EDGE_MATCH_RANGE = 0.7;     // RGB distance (0-1 scale) at which the match counts as "fully different"
const EDGE_MATCH_INVERT = false;  // true = contrasting colors get MORE opacity

// ---- white border: lighten the glow toward white ----
const WHITE_EDGE_START = 0.70;    // edge brightness (lowest RGB channel) where whitening begins
const WHITE_EDGE_MAX_CHROMA = 0.12; // border must be fairly neutral (not a pastel color)
const WHITE_BLEND = 0.85;         // how far toward pure white the glow goes at a fully white border (0-1)

// Hue preference multipliers (degrees). Tweak freely.
const HUE_PREFERENCE = [
    { from: 345, to: 360, f: 1.0 },   // red / hot pink
    { from: 0,   to: 15,  f: 1.1 },   // red
    { from: 15,  to: 45,  f: 0.8 },  // orange
    { from: 45,  to: 70,  f: 0.5 },   // yellow
    { from: 70,  to: 100, f: 0.45 },  // yellow-green
    { from: 100, to: 165, f: 0.5 },   // green
    { from: 165, to: 190, f: 0.9 },   // teal / cyan
    { from: 190, to: 250, f: 1.4 },   // blue
    { from: 250, to: 300, f: 1.4 },   // purple
    { from: 300, to: 345, f: 1.4 },   // magenta / pink
];

function huePreference(hue) {
    for (const r of HUE_PREFERENCE) if (hue >= r.from && hue < r.to) return r.f;
    return 1;
}

const PROXY = (src) => "https://wsrv.nl/?url=" + encodeURIComponent(src) + "&w=64";

// img -> glow color string, or null. Handles hosts that block pixel reads.
export async function getAuraColor(img){
    const src = img.src;
    let color = needsProxy(src) ? null : extractPalette(img);
    if (!color && /^https?:/i.test(src)) {
        try { color = extractPalette(await loadImage(PROXY(src))); }
        catch (err) { console.warn("Proxy color extraction failed:", err); }
    }
    return color;
}

export function extractPalette(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return null;

    const scale = AURA_SIZE / Math.max(w, h);
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    let data;
    try {
        ctx.drawImage(img, 0, 0, cw, ch);
        data = ctx.getImageData(0, 0, cw, ch).data;
    } catch (err) {
        console.warn("Palette extraction failed (likely CORS-tainted image):", err);
        return null;
    }

    const px = (x, y) => {
        const i = (y * cw + x) * 4;
        return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, data[i + 3]];
    };

    // ---- edge average + background detection: is the border roughly one flat color? ----
    let bg = null;
    let edgeMean = null;
    {
        const border = [];
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
            if (x < 2 || y < 2 || x >= cw - 2 || y >= ch - 2) border.push(px(x, y));
        }
        const n = border.length;
        if (n) {
            const mean = [0, 1, 2].map(k => border.reduce((s, p) => s + p[k], 0) / n);
            edgeMean = mean;
            const dev = border.reduce((s, p) =>
                s + Math.hypot(p[0] - mean[0], p[1] - mean[1], p[2] - mean[2]), 0) / n;
            if (dev < BG_UNIFORMITY) bg = mean;
        }
    }

    const bins = Array.from({ length: HUE_BINS }, () => ({ w: 0, r: 0, g: 0, b: 0, c: 0 }));
    let vividCount = 0;
    // neutral accumulator (fallback only)
    let nr = 0, ng = 0, nb = 0, nCount = 0;

    for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
            const [r, g, b, a] = px(x, y);
            if (a < 128) continue;

            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            const d = max - min;
            const l = (max + min) / 2;

            const isBg = bg && Math.hypot(r - bg[0], g - bg[1], b - bg[2]) < BG_DISTANCE;

            // greys, near-whites, near-blacks: only feed the fallback
            if (d < MIN_CHROMA || l > 0.93 || l < 0.08) {
                if (!isBg && l > 0.08 && l < 0.93) { nr += r; ng += g; nb += b; nCount++; }
                continue;
            }

            // hue (needed for the brown penalty below)
            let hue;
            if (max === r)      hue = ((g - b) / d + 6) % 6;
            else if (max === g) hue = (b - r) / d + 2;
            else                hue = (r - g) / d + 4;
            hue *= 60;

            // 1. vividness
            let weight = (d - CHROMA_FLOOR) ** CHROMA_POWER;

            // very light (pastel/washed-out) colors count for less
            if (l > LIGHT_PENALTY_START) {
                weight *= Math.max(0, (0.93 - l) / (0.93 - LIGHT_PENALTY_START));
            }

            // dark colors count for less; dark oranges/yellows (brown) count for much less
            if (l < DARK_START) {
                let dark = Math.max(0, (l - DARK_FLOOR) / (DARK_START - DARK_FLOOR));
                if (hue >= 10 && hue < 60) dark **= BROWN_EXTRA;
                weight *= dark;
            }

            if (isBg) weight *= BG_WEIGHT; else vividCount++;

            // pixels toward the edge matter more (0 at center, 1 at the border)
            const dx = x / cw - 0.5, dy = y / ch - 0.5;
            const edge = Math.min(1, Math.max(Math.abs(dx), Math.abs(dy)) * 2);
            weight *= 1 + EDGE_BOOST * edge;

            const bin = bins[Math.floor(hue / (360 / HUE_BINS)) % HUE_BINS];
            bin.w += weight;
            bin.r += r * weight;
            bin.g += g * weight;
            bin.b += b * weight;
            bin.c += d * weight;
        }
    }

    // 3. no vivid color with fair prominence -> greys/lights are allowed to win
    const hasVivid = vividCount >= MIN_VIVID_COVERAGE * cw * ch;
    if (hasVivid) {
        // 2 + 4. smoothed bin score * hue preference, pick the best
        let best = -1, bestScore = 0;
        for (let i = 0; i < HUE_BINS; i++) {
            const bin = bins[i];
            if (bin.w === 0 || bin.c / bin.w < MIN_BIN_CHROMA) continue;
            const smoothed = bin.w + 0.5 * (bins[(i + 1) % HUE_BINS].w + bins[(i + HUE_BINS - 1) % HUE_BINS].w);
            const score = smoothed * huePreference((i + 0.5) * (360 / HUE_BINS));
            if (score > bestScore) { best = i; bestScore = score; }
        }
        if (best !== -1) {
            const bin = bins[best];
            return glowColor(
                [bin.r / bin.w, bin.g / bin.w, bin.b / bin.w],
                edgeMean
            );
        }
    }

    if (NEUTRAL_FALLBACK && nCount > 0) {
        return glowColor([nr / nCount, ng / nCount, nb / nCount], edgeMean);
    }
    return null;
}

// ---------------------------------------------------------------------
// COLOR HELPERS
// ---------------------------------------------------------------------
function rgbToHsv(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
        if (max === r)      h = ((g - b) / d + 6) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else                h = (r - g) / d + 4;
        h *= 60;
    }
    return [h, max === 0 ? 0 : d / max, max];
}

function hsvToRgb(h, s, v) {
    const f = (n) => {
        const k = (n + h / 60) % 6;
        return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    };
    return [f(5), f(3), f(1)];
}

// 0-1: how close the picked color is to the average edge color
function edgeMatch(rgb, edgeMean) {
    if (!edgeMean) return 1;
    const dist = Math.hypot(rgb[0] - edgeMean[0], rgb[1] - edgeMean[1], rgb[2] - edgeMean[2]);
    return 1 - Math.min(1, dist / EDGE_MATCH_RANGE);
}


// 0-1: how white the border is. 0 = not white, 1 = pure white.
function edgeWhiteness(edgeMean) {
    if (!edgeMean) return 0;
    const lo = Math.min(...edgeMean);
    const hi = Math.max(...edgeMean);
    if (hi - lo > WHITE_EDGE_MAX_CHROMA) return 0; // tinted border, not white
    return Math.min(1, Math.max(0, (lo - WHITE_EDGE_START) / (1 - WHITE_EDGE_START)));
}

// Takes the picked color (r, g, b in 0-1), pulls it toward a lighter, more
// moderate spot in HSV (hue is never touched), and sets opacity from how
// close the ORIGINAL pick was to the edge average.
function glowColor([r, g, b], edgeMean = null) {
    const raw = [r, g, b];
    let [h, s, v] = rgbToHsv(r, g, b);

    v += (VALUE_TARGET - v) * VALUE_PULL;
    if (s >= SAT_PULL_MIN_S) s += (SAT_TARGET - s) * SAT_PULL;

    let [nr, ng, nb] = hsvToRgb(h, s, v);

    // white border -> push the glow toward white
    const white = edgeWhiteness(edgeMean) * WHITE_BLEND;
    nr += (1 - nr) * white;
    ng += (1 - ng) * white;
    nb += (1 - nb) * white;

    const c = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255);

    let t = edgeMatch(raw, edgeMean);
    if (EDGE_MATCH_INVERT) t = 1 - t;
    const alpha = OPACITY_MIN + (OPACITY_MAX - OPACITY_MIN) * t;

    return `rgba(${c(nr)}, ${c(ng)}, ${c(nb)}, ${alpha.toFixed(2)})`;
}

