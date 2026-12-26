import { useContext, useEffect, useRef, useState } from "react";
import { Color, SRGBColorSpace } from "three";
import { isLocalVideo, positionOf, Screening } from "@/types/cinema";
import { connectFilm, Effects, FilmContext } from "./effects";

export function sampleHalves(pixels: Uint8ClampedArray, colors: [Color, Color]) {
    // 16 × 9 sRGB thumbnail. Preserve darkness as well as hue.
    for (let side = 0; side < 2; side++) {
        let r = 0, g = 0, b = 0;
        for (let row = 0; row < 9; row++) {
            for (let x = 0; x < 8; x++) {
                const i = (16*row + side*8 + x)*4;
                r += pixels[i]; g += pixels[i+1]; b += pixels[i+2];
            }
        }
        const n = 72 * 255;
        colors[side].setRGB(r/n, g/n, b/n, SRGBColorSpace);
    }
}

type Props = { notify: (text: string) => void } & (
    | { state: Screening; sync: number; file?: never; onPersonalChange?: never }
    | { file: File; onPersonalChange?: (playing?: boolean) => void; state?: never; sync?: never }
);

export default function LocalFilm({ state, sync, notify, file, onPersonalChange }: Props) {
    const host = useRef<HTMLDivElement>(null);
    const fx = useContext(Effects);
    const [, setScreenVideo] = useContext(FilmContext);
    const [film, setFilm] = useState<HTMLVideoElement>();
    const path = state?.video;
    useEffect(() => {
        if (!file && (!path || !isLocalVideo(path))) return;
        // A File stays in this tab. Never accept object URLs from the room.
        const objectUrl = file ? URL.createObjectURL(file) : undefined;
        if (file) onPersonalChange?.(false);
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.src = objectUrl ?? path!;
        host.current!.append(video);
        const canvas = document.createElement("canvas");
        canvas.width = 16;
        canvas.height = 9;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const colors: [Color, Color] = [new Color(), new Color()];
        let disconnect: (() => void) | undefined;
        try { disconnect = connectFilm(fx, video); }
        catch { notify("立体音響を初期化できません。通常の音声で再生します。"); }
        let last = -1;
        const timer = window.setInterval(() => {
            if (!context || video.readyState < 2 || last === video.currentTime) return;
            last = video.currentTime;
            try {
                context.drawImage(video, 0, 0, 16, 9);
                sampleHalves(context.getImageData(0, 0, 16, 9).data, colors);
                fx.colors = colors;
            } catch {
                clearInterval(timer);
                fx.colors = undefined;
                notify("映像の色を取得できないため、標準の照明を使います。");
            }
        }, 100);
        video.onloadedmetadata = () => setFilm(video);
        video.onloadeddata = () => setScreenVideo(video);
        video.onerror = () => notify(file
            ? "この動画を開けません。H.264／AAC の MP4 または WebM をお試しください。"
            : "動画が見つからないか、ブラウザが対応していない形式です。");
        video.onended = () => notify(file ? "再生が終了しました。" : "動画が終了しました。再び見るには「先頭」を押してください。");
        video.onplay = () => {
            if (fx.audio?.state === "suspended") void fx.audio.resume();
            if (disconnect && context) notify("");
            onPersonalChange?.(true);
        };
        video.onpause = () => onPersonalChange?.(false);
        return () => {
            clearInterval(timer);
            fx.colors = undefined;
            setScreenVideo(null);
            video.onloadeddata = video.onloadedmetadata = video.onerror = video.onended = video.onplay = video.onpause = null;
            video.pause();
            disconnect?.();
            video.removeAttribute("src");
            video.load();
            video.remove();
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
                onPersonalChange?.(undefined);
            }
        };
    }, [path, fx, notify, file, onPersonalChange, setScreenVideo]);

    useEffect(() => {
        if (!film?.isConnected) return;
        if (state) film.currentTime = Math.min(positionOf(state), film.duration);
        if (!state || state.playing) {
            film.play().catch(error => {
                if (film.isConnected && error.name !== "AbortError") notify("映像内の再生ボタンを押してください。");
            });
        } else film.pause();
    }, [film, state, sync, notify]);

    return <div className="lake-player" ref={host} />;
}
