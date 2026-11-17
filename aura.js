// aura.js — extractPalette(img) -> [colorA, colorB] | null
function extractPalette(img){
    const SIZE = 48;
    const HUE_BINS = 24;          // 15° per bin
    const MIN_HUE_GAP = 2;        // second color must be >= 30° from the first
    const CENTER_BOOST = 0.6;
    const MIN_CHROMA = 0.15;      // per-pixel: ignore less colorful pixels
    const CHROMA_FLOOR = 0.10;    // weight = (chroma - floor)^2
    const MIN_BIN_CHROMA = 0.20;  // winning hue must be at least this colorful on average
    const MIN_COVERAGE = 0.03;
    const BG_UNIFORMITY = 0.12;
    const BG_DISTANCE = 0.22;
    const BG_WEIGHT = 0.05;
    const SECOND_MIN_RATIO = 0.12;

    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return null;

    const scale = SIZE / Math.max(w, h);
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

    // ---- background detection: is the image border roughly one flat color? ----
    let bg = null;
    {
        const border = [];
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
            if (x < 2 || y < 2 || x >= cw - 2 || y >= ch - 2) border.push(px(x, y));
        }
        const n = border.length;
        if (n) {
            const mean = [0, 1, 2].map(k => border.reduce((s, p) => s + p[k], 0) / n);
            const dev = border.reduce((s, p) =>
                s + Math.hypot(p[0] - mean[0], p[1] - mean[1], p[2] - mean[2]), 0) / n;
            if (dev < BG_UNIFORMITY) bg = mean;
        }
    }

    const bins = Array.from({ length: HUE_BINS }, () => ({ w: 0, r: 0, g: 0, b: 0, c: 0 }));
    let counted = 0;

    for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
            const [r, g, b, a] = px(x, y);
            if (a < 128) continue;

            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            const d = max - min;
            const l = (max + min) / 2;
            if (d < MIN_CHROMA) continue;
            if (l > 0.93 || l < 0.08) continue;

            let weight = (d - CHROMA_FLOOR) ** 2;

            let isBg = false;
            if (bg && Math.hypot(r - bg[0], g - bg[1], b - bg[2]) < BG_DISTANCE) {
                weight *= BG_WEIGHT;
                isBg = true;
            }
            if (!isBg) counted++;

            const dx = x / cw - 0.5, dy = y / ch - 0.5;
            weight *= 1 + CENTER_BOOST * (1 - Math.min(1, Math.hypot(dx, dy) * 1.4));

            let hue;
            if (max === r)      hue = ((g - b) / d + 6) % 6;
            else if (max === g) hue = (b - r) / d + 2;
            else                hue = (r - g) / d + 4;
            hue *= 60;

            const bin = bins[Math.floor(hue / (360 / HUE_BINS)) % HUE_BINS];
            bin.w += weight;
            bin.r += r * weight;
            bin.g += g * weight;
            bin.b += b * weight;
            bin.c += d * weight;
        }
    }

    if (counted < MIN_COVERAGE * cw * ch) return null;

    const scores = bins.map((bin, i) =>
        bin.w + 0.5 * (bins[(i + 1) % HUE_BINS].w + bins[(i + HUE_BINS - 1) % HUE_BINS].w));
    const first = scores.indexOf(Math.max(...scores));
    if (bins[first].w === 0) return null;
    if (bins[first].c / bins[first].w < MIN_BIN_CHROMA) return null; // muted image

    // Second color: favor hues that are far from the first (contrast), not just big ones.
    const circDist = (a, b) => Math.min(Math.abs(a - b), HUE_BINS - Math.abs(a - b));
    let second = -1, secondScore = 0;
    for (let i = 0; i < HUE_BINS; i++) {
        const dist = circDist(i, first);
        if (dist < MIN_HUE_GAP) continue;
        if (bins[i].w === 0 || bins[i].c / bins[i].w < MIN_BIN_CHROMA) continue;
        const s = scores[i] * (0.5 + 0.5 * dist / (HUE_BINS / 2));
        if (s > secondScore) { second = i; secondScore = s; }
    }
    if (scores[second] < scores[first] * SECOND_MIN_RATIO) second = -1;

    const avg = (bin) => [bin.r / bin.w, bin.g / bin.w, bin.b / bin.w];
    const rgbA = avg(bins[first]);
    const rgbB = second === -1 ? rgbA.map(v => v * 0.85) : avg(bins[second]);

    return [glowColor(rgbA), glowColor(rgbB)];
}

// Scales the real color lighter/darker into a visible range. Never touches hue,
// and never boosts saturation, so beige stays beige and pink stays pink.
function glowColor([r, g, b]) {
    const l = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
    let k = 1;
    if (l > 0.70) k = 0.70 / l;
    else if (l < 0.45) k = 0.45 / l;
    const c = (v) => Math.round(Math.min(1, v * k) * 255);
    return `rgb(${c(r)}, ${c(g)}, ${c(b)})`;
}