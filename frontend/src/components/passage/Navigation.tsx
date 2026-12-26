import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { VisitorContext } from "@/App";
import "./passage.css";

type Route = { city: boolean; near: boolean };
type Controls = { progress: number; requested: boolean; update: (route: Route) => void };
export const Navigation = createContext<Controls>({ progress:0, requested: false, update: () => {} });

export function usePassage(watching: boolean, active: boolean, setActive: (value: boolean) => void) {
    const { lastMessageData } = useContext(VisitorContext);
    const [route, update] = useState<Route>({city:false, near:false});
    const navigation = useMemo(() => ({ progress:0, requested:false, update }), []);
    function enter() {
        if (watching) return;
        navigation.requested = true;
        setActive(true);
    }
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.code === "KeyF" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) enter();
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [watching, setActive, navigation]);
    const prompt = !watching && route.near && (
        <button type="button" className={active ? "gate-hint moving" : "gate-hint"} onClick={enter}>
            <svg width="17" height="19" viewBox="0 0 18 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M2 18V2h13v16M0 18h18M6 2v16l7-2V4z" strokeLinejoin="round"/>
                <circle cx="10.5" cy="10" r=".55"/>
            </svg>
            {lastMessageData.door ? "扉を閉じる" : (route.city ? "湖畔" : "灯街")+"の扉を開く"} <kbd>F</kbd>
        </button>
    );
    return { navigation, prompt, city:route.city };
}
