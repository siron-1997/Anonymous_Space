export type Clock = { video: string; revision: string; playing: boolean; position: number };
export type Screening = Clock & { received: number };
export type Control = { action: "load"; video: string } | { action: "seek"; position: number }
    | { action: "play" | "pause" | "clear" };
export type CinemaCommand = Control & { type: "cinema"; revision: string | null };

export function positionOf(state: Screening, now = performance.now()) {
    return Math.min(86400, state.position + (state.playing ? Math.max(0, now - state.received) / 1000 : 0));
}

export function isLocalVideo(path: string) {
    return /^\/media\/[a-zA-Z0-9_-]{1,80}\.(mp4|webm)$/.test(path);
}

export function videoId(input: string) {
    if (isLocalVideo(input.trim())) return input.trim();
    try {
        const url = new URL(input.trim());
        if (url.origin === location.origin && !url.username && !url.password && isLocalVideo(url.pathname))
            return url.pathname;
        if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
        let id: string | null = null;
        if (url.hostname === "youtu.be") {
            id = url.pathname.slice(1);
        } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(url.hostname)) {
            id = url.pathname === "/watch" ? url.searchParams.get("v")
                : url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)\/?$/)?.[1] ?? null;
        }
        return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    } catch {
        return null;
    }
}
