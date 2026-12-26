import { useContext, useEffect, useRef, useState } from "react";
import { Color, SRGBColorSpace } from "three";
import { isLocalVideo, positionOf, Screening } from "@/types/cinema";
import { connectFilm, Effects } from "./effects";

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

type Props = { state: Screening; sync: number; notify: (text: string) => void };

export default function LocalFilm({ state, sync, notify }: Props) {
    const host = useRef<HTMLDivElement>(null);
    const fx = useContext(Effects);
    const [film, setFilm] = useState<HTMLVideoElement>();
    const path = state.video;
    useEffect(() => {
        if (!isLocalVideo(path)) return;
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.src = path;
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
        video.onerror = () => notify("動画が見つからないか、ブラウザが対応していない形式です。");
        video.onended = () => notify("動画が終了しました。再び見るには「先頭」を押してください。");
        video.onplay = () => { if (fx.audio?.state === "suspended") void fx.audio.resume(); };
        return () => {
            clearInterval(timer);
            fx.colors = undefined;
            video.onloadedmetadata = video.onerror = video.onended = video.onplay = null;
            video.pause();
            disconnect?.();
            video.removeAttribute("src");
            video.load();
            video.remove();
        };
    }, [path, fx, notify]);

    useEffect(() => {
        if (!film?.isConnected) return;
        film.currentTime = Math.min(positionOf(state), film.duration);
        if (state.playing) {
            film.play().catch(error => {
                if (film.isConnected && error.name !== "AbortError") notify("映像内の再生ボタンを押してください。");
            });
        } else film.pause();
    }, [film, state, sync, notify]);

    return <div className="lake-player" ref={host} />;
}
