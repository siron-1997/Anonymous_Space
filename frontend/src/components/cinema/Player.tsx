import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { positionOf, Screening } from "@/types/cinema";

import { Effects } from "./effects";

type Player = {
    setVolume(value: number): void;
    seekTo(seconds: number, allowSeekAhead: boolean): void;
    playVideo(): void;
    pauseVideo(): void;
    destroy(): void;
};
type YouTube = {
    Player: new (frame: HTMLIFrameElement, config: { events: {
        onReady(event: {target: Player}): void;
        onAutoplayBlocked(): void;
        onError(event: {data: number}): void;
        onStateChange(event: {data: number}): void;
    } }) => Player;
};
declare global {
    interface Window {
        YT?: YouTube;
        onYouTubeIframeAPIReady?: () => void;
    }
}

let loading: Promise<YouTube> | undefined;
function api() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!loading) loading = new Promise<YouTube>((resolve, reject) => {
        const script = document.createElement("script");
        const fail = () => {
            clearTimeout(timeout);
            script.remove();
            loading = undefined;
            reject(new Error("YouTube unavailable"));
        };
        const timeout = window.setTimeout(fail, 15000);
        window.onYouTubeIframeAPIReady = () => {
            clearTimeout(timeout);
            if (window.YT?.Player) resolve(window.YT);
            else fail();
        };
        script.onerror = fail;
        script.src = "https://www.youtube.com/iframe_api";
        document.head.append(script);
    });
    return loading;
}

type Props = { state: Screening; sync: number; notify: (text: string) => void };

export default function PlayerView({ state, sync, notify }: Props) {
    const fx = useContext(Effects);
    const container = useRef<HTMLDivElement>(null);
    const current = useRef<Player | null>(null);
    const [ready, setReady] = useState(0);
    const [presented, setPresented] = useState(false);
    const { video } = state;

    useLayoutEffect(() => {
        const element = container.current!;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.intersectionRatio > 0.5) {
                // Gate the first playback only. A camera movement is not a room command.
                observer.disconnect();
                setPresented(true);
            }
        }, { threshold: [0, 0.51] });
        observer.observe(element);
        let disposed = false;
        let instance: Player | undefined;
        notify("YouTube に接続中…");
        const timeout = window.setTimeout(() => {
            notify("読み込めません。「自分の視聴を終了」を押して再度視聴してください。");
        }, 20000);
        api().then(yt => {
            if (disposed) return;
            const frame = document.createElement("iframe");
            frame.title = "Lake Cinema • YouTube";
            frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
            // Only this opt-in frame sends the origin. The rest of the site keeps no-referrer.
            frame.referrerPolicy = "strict-origin-when-cross-origin";
            const params = new URLSearchParams({ enablejsapi: "1", playsinline: "1", origin: location.origin });
            frame.src = `https://www.youtube-nocookie.com/embed/${video}?${params}`;
            element.replaceChildren(frame);
            instance = new yt.Player(frame, { events: {
                onReady(event) {
                    if (disposed) return;
                    clearTimeout(timeout);
                    notify("");
                    current.current = event.target;
                    event.target.setVolume(Math.round(100 * fx.master * fx.attenuation));
                    setReady(n => n + 1);
                },
                onAutoplayBlocked() {
                    if (!disposed) notify("映像内の再生ボタンを押してから「同期」を押してください。");
                },
                onError(event) {
                    if (disposed) return;
                    clearTimeout(timeout);
                    notify(`再生できません（${event.data}）。埋め込み可能な別の動画をお試しください。`);
                },
                onStateChange({ data }) {
                    if (disposed) return;
                    if (data === 0) notify("動画が終了しました。最初から見るには「先頭」を押してください。");
                    if (data === 1) notify("");
                },
            } });
        }).catch(() => {
            clearTimeout(timeout);
            if (!disposed) notify("YouTube に接続できません。通信環境をご確認ください。");
        });
        return () => {
            disposed = true;
            clearTimeout(timeout);
            observer.disconnect();
            current.current = null;
            try { instance?.destroy(); } catch { /* The SDK may have removed the frame already. */ }
            element.replaceChildren();
        };
    }, [video, notify, fx]);

    useEffect(() => {
        const player = current.current;
        if (!player) return;
        let previous = Math.round(100 * fx.master * fx.attenuation);
        const timer = window.setInterval(() => {
            const volume = Math.round(100 * fx.master * fx.attenuation);
            if (volume !== previous && current.current === player) {
                player.setVolume(volume);
                previous = volume;
            }
        }, 100);
        return () => clearInterval(timer);
    }, [ready, fx]);

    useEffect(() => {
        const player = current.current;
        if (!presented || !player || !container.current?.querySelector("iframe")?.isConnected) return;
        try {
            player.seekTo(positionOf(state), true);
            if (state.playing) player.playVideo();
            else player.pauseVideo();
        } catch {
            notify("接続できません。「自分の視聴を終了」を押して再度視聴してください。");
        }
    }, [ready, presented, state, sync, notify]);

    return <div className="lake-player" ref={container} />;
}
