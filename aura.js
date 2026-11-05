// COLOR EXTRACTION
// Picks 2 prominent colors from a loaded <img>, weighting vivid pixels far above
// grey ones. Mostly-grey images still return whatever colors "pop" in them.
// Returns ["hsl(...)", "hsl(...)"] or null if the canvas is tainted (CORS).

const PALETTE_SAMPLE_SIZE = 64;   // image is downscaled to ~64px for speed
const PALETTE_MIN_DISTANCE = 150;  // how different color #2 must be from #1 (RGB distance)

function rgbToHsl(r, g, b){
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h;
    if (max === r)      h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else                h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    return [h, s, l];
}

// Make a picked color glow-friendly: not too dark/light, a bit more vivid
// (but leave truly grey colors grey).
function toGlowColor(h, s, l){
    if (s > 0.1) s = Math.max(s, 0.35);
    l = Math.min(Math.max(l, 0.5), 0.75);
    return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

function extractPalette(img){
    try {
        const scale = PALETTE_SAMPLE_SIZE / Math.max(img.naturalWidth, img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h); // throws if tainted

        // Bucket pixels (16 levels per channel), weighting by vividness (chroma²).
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4){
            if (data[i + 3] < 128) continue; // skip transparent
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const [, s, l] = rgbToHsl(r, g, b);
            const chroma = (1 - Math.abs(2 * l - 1)) * s; // 0 for grey/black/white
            const weight = 0.01 + chroma * chroma;        // grey still counts, barely

            const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
            const bk = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0 };
            bk.w += weight;
            bk.r += r * weight;
            bk.g += g * weight;
            bk.b += b * weight;
            buckets.set(key, bk);
        }
        if (buckets.size === 0) return null;

        const ranked = [...buckets.values()]
            .sort((a, b) => b.w - a.w)
            .map(bk => [bk.r / bk.w, bk.g / bk.w, bk.b / bk.w]);

        const first = ranked[0];
        const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const second = ranked.find(c => dist(c, first) > PALETTE_MIN_DISTANCE);

        const [h1, s1, l1] = rgbToHsl(...first);
        const c1 = toGlowColor(h1, s1, l1);

        let c2;
        if (second){
            const [h2, s2, l2] = rgbToHsl(...second);
            c2 = toGlowColor(h2, s2, l2);
        } else {
            // image is basically one color: pair it with a nearby hue
            c2 = toGlowColor((h1 + 40) % 360, s1, l1);
        }
        return [c1, c2];
    } catch (err) {
        console.warn("Palette extraction failed (likely CORS-tainted image):", err);
        return null;
    }
}