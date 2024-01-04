import { useState, useEffect } from "react";
import { BREAK_POINT_MB, BREAK_POINT_TB } from "../data/break-points";

const useIconSize = (mb: number, tb: number, pc: number) => {
    const [iconSize, setIconSize] = useState<number>(0);

    const resize = (): void => {
        // ウィンドウのインナー幅
        const width: number = window.innerWidth;
        // モバイル、タブレッド、PCのサイズ幅に応じてアイコンサイズを更新
        switch (true) {
            case width < BREAK_POINT_MB:
                setIconSize(mb);
                break;
            case width >= BREAK_POINT_MB && width < BREAK_POINT_TB:
                setIconSize(tb);
                break;
            case width >= BREAK_POINT_TB:
                setIconSize(pc);
                break;
            default:
                break;
        }
    }

    useEffect(() => {
        resize();
        window.addEventListener('resize', resize);
        return () => {
            window.removeEventListener('resize', resize);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return iconSize;
}

export default useIconSize;