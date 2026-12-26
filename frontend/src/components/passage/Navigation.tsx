import { createContext, useContext, useEffect, useMemo, useState, useLayoutEffect } from "react";
import { VisitorContext } from "@/App";
import { dialId, exitOf, Gate, lakeGate, linked, worldNames } from "./travel";
import "./passage.css";

type Route = { gate: Gate; near: boolean };
type Controls = { destination:number; progress: number[]; requested: boolean; update: (route: Route) => void };
const initial = () => Array<number>(dialId+1).fill(0);
export const Navigation = createContext<Controls>({ destination:1, progress:initial(), requested: false, update: () => {} });

export function usePassage(watching: boolean, active: boolean, setActive: (value: boolean) => void) {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);
    const [route, update] = useState<Route>({gate:lakeGate, near:false});
    const dial=lastMessageData.dial;
    const destination=dial?.destination ?? 1;
    const special=route.gate.id===dialId;
    const connected=linked(route.gate,destination);
    const open=special ? dial?.open : lastMessageData.doors?.[route.gate.id];
    const progress=useMemo(initial,[]);
    // A delayed or background tab can miss the entire closing animation.
    // Never carry its previously open panels over to a new destination.
    useLayoutEffect(()=>{progress[dialId]=0;},[destination,progress]);
    const navigation = useMemo(() => ({ destination, progress, requested:false, update }), [destination,progress]);
    const canTurn=special && route.near && dial && !dial.open && !dial.closing && (!route.gate.world || !connected);
    function select() {
        if (watching || !canTurn || progress[dialId]>0) return;
        sendJsonMessage({type:"dial",destination:route.gate.world || destination%3+1});
    }
    function enter() {
        if (watching) return;
        navigation.requested = true;
        setActive(true);
    }
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.code === "KeyR" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) select();
            if (e.code === "KeyF" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) enter();
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [watching, setActive, navigation, canTurn, route, sendJsonMessage]);
    const prompt = !watching && route.near && (
        <div className={active ? "gate-hint moving" : "gate-hint"}>
        {special && (!route.gate.world || !connected) &&
            <button type="button" disabled={!canTurn} onClick={select}>
                <span className="dial-dot" style={{background:["","#64caff","#ff6338","#ffc351"][destination]}}/>
                {route.gate.world ? (canTurn ? "湖畔とつなぐ" : "ほかの行き先で使用中") : "行き先を変更"} <kbd>R</kbd>
            </button>}
        {connected && <button type="button" disabled={special && (!dial || dial.closing)} onClick={enter}>
            <svg width="17" height="19" viewBox="0 0 18 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M2 18V2h13v16M0 18h18M6 2v16l7-2V4z" strokeLinejoin="round"/>
                <circle cx="10.5" cy="10" r=".55"/>
            </svg>
            {special && dial?.closing ? "閉じています" : open ? "扉を閉じる" : worldNames[exitOf(route.gate,destination).world]+"への扉を開く"} <kbd>F</kbd>
        </button>}
        </div>
    );
    return { navigation, prompt, city:route.gate.world!==0 };
}
