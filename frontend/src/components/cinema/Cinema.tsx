import { useContext, useEffect, useRef, useState, RefObject } from "react";
import { VisitorContext } from "@/App";
import { breeze, Effects } from "./effects";
import LocalFilm from "./LocalFilm";
import { isLocalVideo, Control, positionOf, Screening, videoId } from "@/types/cinema";
import PlayerView from "./Player";
import "./cinema.css";

type Props = {
    onPersonalChange?: (playing?: boolean) => void;
    walking: boolean;
    near: boolean;
    watching: boolean;
    display: RefObject<HTMLDivElement | null>;
    surface: RefObject<HTMLDivElement | null>;
    setIsLocked: (value: boolean) => void;
    setWatching: (value: boolean) => void;
};

function Time({ state }: { state: Screening }) {
    const [, tick] = useState(0);
    useEffect(() => {
        if (!state.playing) return;
        const id = window.setInterval(() => tick(v => v+1), 500);
        return () => clearInterval(id);
    }, [state.playing]);
    const t = Math.floor(positionOf(state));
    return <span className="lake-time">{Math.floor(t/60)}:{String(t%60).padStart(2,"0")}</span>;
}

export default function Cinema({ onPersonalChange, walking, near, watching, display, surface, setWatching, setIsLocked }: Props) {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);
    const { cinema, busy, visitor_info } = lastMessageData;
    const fx = useContext(Effects);
    const [volume, setVolume] = useState(Math.round(fx.master * 100));
    const [ambience, setAmbience] = useState(false);
    useEffect(() => {
        if (ambience) return breeze(fx);
    }, [ambience, fx]);
    const local = !!cinema && isLocalVideo(cinema.video);
    const picker = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File>();
    const [url, setUrl] = useState("");
    const [consent, setConsent] = useState<string>();
    const [feedback, setFeedback] = useState("");
    const [notice, setNotice] = useState("");
    const [sync, setSync] = useState(0);
    const viewing = !file && cinema && consent === cinema.video;
    const canOpen = near || Boolean(file || viewing);
    function chooseFile(next: File) {
        if (!/\.(mp4|webm)$/i.test(next.name) || !next.size) {
            setFeedback("MP4 または WebM の動画ファイルを選んでください。");
            return;
        }
        if (window.AudioContext) {
            try { fx.startAudio(); } catch { /* LocalFilm can still play with native audio. */ }
        }
        setConsent(undefined);
        setFeedback("");
        setNotice("");
        setUrl("");
        setFile(next);
    }
    function close() {
        setWatching(false);
        setIsLocked(true);
    }
    function open() {
        if (document.pointerLockElement) document.exitPointerLock();
        setIsLocked(false);
        setWatching(true);
    }
    useEffect(() => {
        function key(event: KeyboardEvent) {
            if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
            if (watching && event.key === "Escape") close();
            if (!watching && canOpen && event.code === "KeyE") open();
        }
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [watching, canOpen, setWatching, setIsLocked]);

    useEffect(() => {
        if (!file && (!cinema || cinema.video !== consent)) setNotice("");
    }, [cinema, consent, file]);
    // Keep consent pending while the room acknowledges a newly submitted URL.
    useEffect(() => {
        if (!cinema?.video) setConsent(undefined);
    }, [cinema?.video]);
    useEffect(() => {
        if (busy) setFeedback("ほかの操作と重なりました。少し待ってから再度お試しください。");
    }, [busy]);

    function send(command: Control) {
        const sent = sendJsonMessage({ type: "cinema", ...command, revision: cinema?.revision ?? null });
        setFeedback(sent ? "" : "送信できません。接続を確認してください。");
        return sent;
    }
    function watch(video: string) {
        if (isLocalVideo(video) && window.AudioContext) fx.startAudio();
        setConsent(video);
    }
    function submit(event: React.FormEvent) {
        event.preventDefault();
        if (/^["']?(?:[a-z]:[\\/]|file:|\\\\|\/Users\/|\/home\/)/i.test(url.trim())) {
            setFeedback("PCのパスは直接開けません。「PCの動画を選ぶ」からファイルを指定してください。");
            return;
        }
        const video = videoId(url);
        if (!video) {
            setFeedback("YouTube の動画URLか /media/名前.mp4・.webm（半角英数字、_、-）を入力してください。");
            return;
        }
        if (send({ action: "load", video })) {
            setUrl("");
            setNotice("");
            watch(video);
        }
    }

    return <>
        {(file || viewing) && <div className="lake-viewport" inert={!!(file || local) && !watching}>
            <div className="lake-surface" data-source={file || local ? "local" : "youtube"} ref={surface}>
                {file ? <LocalFilm key="personal" file={file} notify={setNotice} onPersonalChange={onPersonalChange} />
                    : viewing && (local ? <LocalFilm key={cinema.video} state={cinema} sync={sync} notify={setNotice} />
                    : <PlayerView key={cinema.video} state={cinema} sync={sync} notify={setNotice} />)}
            </div>
        </div>}
        {!watching && (!walking || canOpen) && (
            <button type="button" className={walking ? "lake-open nearby" : "lake-open"} onClick={open}>
                {canOpen && <kbd>E</kbd>} {file || viewing ? "シアター操作" : cinema ? "上映中のシアターへ" : "シアターを開く"}
            </button>
        )}
        {watching && <section className="lake-view" role="dialog" aria-label="湖畔シアター"
            onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }}
            onDrop={event => {
                event.preventDefault();
                const next = event.dataTransfer.files[0];
                if (next) chooseFile(next);
            }}
            onPaste={event => {
                const next = event.clipboardData.files[0];
                if (next) { event.preventDefault(); chooseFile(next); }
            }}>
            <header>
                <strong>Lake Cinema</strong>
                <span>{visitor_info.length}人が入室中</span>
                <button onClick={close}>空間に戻る　×</button>
            </header>
            <div className={file || !cinema ? "lake-screen expanded" : "lake-screen"} ref={display} />
            <div className="lake-desk">
                <div className="lake-sound">
                    <label>個人音量
                        <input type="range" min="0" max="100" value={volume}
                            onChange={e => {
                                fx.master = e.target.valueAsNumber / 100;
                                setVolume(e.target.valueAsNumber);
                            }} />
                        {volume}%
                    </label>
                    {window.AudioContext && <button type="button" aria-pressed={ambience}
                        onClick={() => {
                            if (!ambience) fx.startAudio();
                            setAmbience(!ambience);
                        }}>環境音 {ambience ? "ON" : "OFF"}</button>}
                </div>
                {file ? <div className="lake-topline">
                    <b><i className="live" />自分だけ</b>
                    <span className="lake-filename" title={file.name}>{file.name}</span>
                    <button onClick={() => { setFile(undefined); setNotice(""); setFeedback(""); }}>再生を終了</button>
                </div> : <>
                    <div className="lake-topline">
                        <b><i className={cinema?.playing ? "live" : ""} />
                            {cinema ? cinema.playing ? "上映中" : "一時停止中" : "上映待ち"}
                        </b>
                        {cinema && <><Time state={cinema} /><code>{cinema.video}</code></>}
                        {cinema && !viewing && <button className="lake-primary" onClick={() => watch(cinema.video)}>視聴する</button>}
                        {viewing && <>
                            <button onClick={() => setSync(n => n + 1)}>同期</button>
                            <button onClick={() => setConsent(undefined)}>自分の視聴を終了</button>
                        </>}
                    </div>
                    {cinema && <div className="lake-controls">
                        <span>全員の操作</span>
                        <button onClick={() => send({action:"seek", position:0})}>先頭</button>
                        <button onClick={() => send({action:"seek", position:Math.max(0, positionOf(cinema)-10)})}>−10秒</button>
                        <button onClick={() => send({action:cinema.playing ? "pause" : "play"})}>
                            {cinema.playing ? "一時停止" : "再生"}
                        </button>
                        <button onClick={() => send({action:"seek", position:Math.min(86400, positionOf(cinema)+10)})}>＋10秒</button>
                        <button onClick={() => send({action:"clear"})}>上映終了</button>
                    </div>}
                    <form onSubmit={submit}>
                        <input type="text" aria-label="YouTube URL または自前動画のパス" placeholder="YouTube URL または /media/movie.mp4" autoComplete="off"
                            maxLength={2048} value={url} onChange={e => { setUrl(e.target.value); setFeedback(""); }} />
                        <button type="submit" className="lake-primary">{cinema ? "動画を変更" : "上映する"}</button>
                    </form>
                </>}
                <div className="lake-file">
                    <input ref={picker} hidden type="file" accept=".mp4,.webm" aria-label="PCの動画ファイル"
                        onChange={event => {
                            const next = event.target.files?.[0];
                            event.target.value = "";
                            if (next) chooseFile(next);
                        }} />
                    <button type="button" onClick={() => picker.current?.click()}>
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 20V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v3M3 20l3-9h17l-3 9Z" />
                        </svg>
                        {file ? "別の動画を選ぶ" : "PCの動画を選ぶ"}
                    </button>
                    <span>{file ? "照明連動・立体音響" : "自分だけで再生 · MP4 / WebM"}</span>
                </div>
                <div className="lake-note" role="status">
                    {feedback || notice || (file ? "動画はこのブラウザ内で再生されます。ほかの参加者には共有されません。"
                        : viewing ? "映像内の操作は自分だけに反映されます。ずれたら「同期」を押してください。"
                        : local ? "自前動画は映像の色と照明が連動します。動画の変更は全員に反映されます。"
                        : "YouTube 動画の上映・視聴時は YouTube に接続します。動画の変更は全員に反映されます。")}
                </div>
            </div>
        </section>}
    </>;
}
