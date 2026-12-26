import { useContext, useEffect, useState, RefObject } from "react";
import { VisitorContext } from "@/App";
import { Control, positionOf, Screening, videoId } from "@/types/cinema";
import PlayerView from "./Player";
import "./cinema.css";

type Props = {
    walking: boolean;
    near: boolean;
    watching: boolean;
    display: RefObject<HTMLDivElement | null>;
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

export default function Cinema({ walking, near, watching, display, setWatching, setIsLocked }: Props) {
    const { lastMessageData: { cinema } } = useContext(VisitorContext);
    function open() {
        if (document.pointerLockElement) document.exitPointerLock();
        setIsLocked(false);
        setWatching(true);
    }
    useEffect(() => {
        function key(event: KeyboardEvent) {
            if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
            if (watching && event.key === "Escape") setWatching(false);
            if (!watching && near && event.code === "KeyE") open();
        }
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [watching, near, setWatching, setIsLocked]);

    if (watching) return <Console display={display} close={() => setWatching(false)} />;
    if (walking && !near) return null;
    return <button type="button" className={walking ? "lake-open nearby" : "lake-open"} onClick={open}>
        {near && <kbd>E</kbd>} {cinema ? "上映中のシアターへ" : "シアターを開く"}
    </button>;
}

function Console({ display, close }: Pick<Props, "display"> & { close: () => void }) {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);
    const { cinema, busy, visitor_info } = lastMessageData;
    const [seenBusy] = useState(busy);
    const [url, setUrl] = useState("");
    const [consent, setConsent] = useState<string>();
    const [feedback, setFeedback] = useState("");
    const [notice, setNotice] = useState("");
    const [sync, setSync] = useState(0);
    const watching = cinema && consent === cinema.video;

    useEffect(() => {
        if (!cinema || cinema.video !== consent) setNotice("");
    }, [cinema, consent]);
    useEffect(() => {
        if (busy && busy !== seenBusy) setFeedback("ほかの操作と重なりました。少し待ってから再度お試しください。");
    }, [busy, seenBusy]);

    function send(command: Control) {
        const sent = sendJsonMessage({ type: "cinema", ...command, revision: cinema?.revision ?? null });
        setFeedback(sent ? "" : "送信できません。接続を確認してください。");
        return sent;
    }
    function submit(event: React.FormEvent) {
        event.preventDefault();
        const video = videoId(url);
        if (!video) {
            setFeedback("YouTube の動画URL（https://www.youtube.com/watch?v=… または https://youtu.be/…）を入力してください。");
            return;
        }
        if (send({ action: "load", video })) {
            setUrl("");
            setNotice("");
            setConsent(video);
        }
    }

    return <section className="lake-view" role="dialog" aria-label="湖畔シアター">
        <header>
            <strong>Lake Cinema</strong>
            <span>{visitor_info.length}人が入室中</span>
            <button onClick={close}>空間に戻る　×</button>
        </header>
        <div className="lake-screen" ref={display}>
            {watching && <PlayerView key={cinema.video} state={cinema} sync={sync} notify={setNotice} />}
        </div>
        <div className="lake-desk">
            <div className="lake-topline">
                <b><i className={cinema?.playing ? "live" : ""} />
                    {cinema ? cinema.playing ? "上映中" : "一時停止中" : "上映待ち"}
                </b>
                {cinema && <><Time state={cinema} /><code>{cinema.video}</code></>}
                {cinema && !watching && <button className="lake-primary" onClick={() => setConsent(cinema.video)}>視聴する</button>}
                {watching && <button onClick={() => setSync(n => n + 1)}>同期</button>}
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
                <input type="text" aria-label="YouTube URL" placeholder="YouTube のリンクを貼り付け" autoComplete="off"
                    maxLength={2048} value={url} onChange={e => { setUrl(e.target.value); setFeedback(""); }} />
                <button type="submit" className="lake-primary">{cinema ? "動画を変更" : "上映する"}</button>
            </form>
            <div className="lake-note" role="status">
                {feedback || notice || (watching ? "映像内の操作は自分だけに反映されます。ずれたら「同期」を押してください。"
                    : "上映・視聴を選ぶと YouTube に接続します。動画の変更は部屋全体に反映されます。")}
            </div>
        </div>
    </section>;
}
