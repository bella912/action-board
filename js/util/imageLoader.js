import { IMAGE_ERRORS } from '../core/constraints.js';

// IMAGE LOADER  (js/util/imageLoader.js)
// Owns: turning a URL into a loaded <img>, and explaining why that failed.
// Needs: constraints.js (error wording, CORS host list).
// Exposes: loadImageFromUrl (user-added images), loadImage (plain, used for
//          restoring saves + aura proxy), isImageUrl, describeImageError.
// Knows nothing about the board, cards, or any UI.

const IMAGE_LOAD_TIMEOUT = 15000;

// Hosts that don't send CORS headers: never try to read pixels directly.
const NO_CORS_HOSTS = /(^|\.)pinimg\.com$/i;
export function needsProxy(url){
    try { return NO_CORS_HOSTS.test(new URL(url).hostname); }
    catch { return false; }
}

export class ImageLoadError extends Error {
    constructor(kind, url, status = null){
        super("Image load failed: " + kind + (status ? " (" + status + ")" : ""));
        this.kind = kind;     // "timeout" | "load-failed" | "http-error"
        this.url = url;
        this.status = status;
    }
}

export function isImageUrl(text){
    try {
        const url = new URL(text);
        return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url.pathname);
    } catch {
        return false;
    }
}

// Plain load. Tries with CORS first (so pixels can be read for the aura),
// then without. No status probing, so startup doesn't make extra requests.
export function loadImage(url){
    const attempt = (useCors) => new Promise((resolve, reject) => {
        const img = new Image();
        const timer = setTimeout(() => {
            img.onload = img.onerror = null;
            reject(new ImageLoadError("timeout", url));
        }, IMAGE_LOAD_TIMEOUT);
        if (useCors) img.crossOrigin = "anonymous";
        img.onload = () => { clearTimeout(timer); resolve(img); };
        img.onerror = () => { clearTimeout(timer); reject(new ImageLoadError("load-failed", url)); };
        img.src = url;
    });

    if (!/^https?:/i.test(url) || needsProxy(url)) return attempt(false);
    // a timeout isn't a CORS problem, so don't wait through a second attempt
    return attempt(true).catch((err) =>
        err.kind === "timeout" ? Promise.reject(err) : attempt(false));
}

// Reads the HTTP status of a remote image. Returns null when the browser won't
// let us see it (no CORS headers, network error): then we can't tell.
async function probeStatus(url){
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), IMAGE_LOAD_TIMEOUT);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        ctrl.abort(); // headers are enough, skip downloading the body
        return res.status;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

// loadImage + a status check, so a 404 gives a specific error.
async function loadImageChecked(url){
    if (/^https?:/i.test(url) && !needsProxy(url)) {
        const status = await probeStatus(url);
        if (status !== null && status >= 400) {
            throw new ImageLoadError("http-error", url, status);
        }
    }
    return loadImage(url);
}

// Pinterest: try the biggest version first, then step down, then the URL as given.
function pinterestCandidates(url){
    try {
        if (!/(^|\.)pinimg\.com$/i.test(new URL(url).hostname)) return [url];
    } catch { return [url]; }
    const swap = (size) => url.replace(/\/(originals|\d+x\d*)\//, "/" + size + "/");
    return [...new Set([swap("originals"), swap("736x"), swap("564x"), swap("474x"), url])];
}

// The one entry point for user-added images. Returns a loaded <img> or throws.
export async function loadImageFromUrl(url){
    let lastErr;
    for (const candidate of pinterestCandidates(url)){
        try { return await loadImageChecked(candidate); }
        catch (err) { lastErr = err; }
    }
    throw lastErr;
}

// Decides WHICH failure this is. The wording lives in IMAGE_ERRORS (constraints.js).
export function describeImageError(err, url){
    // Known facts first
    if (!navigator.onLine) return IMAGE_ERRORS.offline;
    if (/^data:/i.test(url || "")) return IMAGE_ERRORS.unreadable;

    if (err?.kind === "http-error") {
        const s = err.status;
        if (s === 404 || s === 410) return IMAGE_ERRORS.notFound;
        if (s === 401 || s === 403) return IMAGE_ERRORS.forbidden;
        if (s === 429)              return IMAGE_ERRORS.rateLimited;
        if (s >= 500)               return IMAGE_ERRORS.serverError;
        return IMAGE_ERRORS.blocked; // other 4xx: nothing more specific to say
    }
    if (err?.kind === "timeout") return IMAGE_ERRORS.timeout;

    // Guesses last: the browser hid the real cause
    if (!isImageUrl(url)) return IMAGE_ERRORS.notAnImage;
    return IMAGE_ERRORS.blocked;
}