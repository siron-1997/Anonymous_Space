import React from "react";
import Keyboard from "./Keyboard";
import Mouse from "./Mouse";
import s from "./Interface.module.css";

type Props = {
    isLocked: boolean;
}

const Interface: React.FC<Props> = ({ isLocked }) => {
    const classNames = "fixed-bottom w-100 h-50 z-0 justify-content-between align-items-center px-5";
    const styles = { transition: "all 0.25s" };

    return (
        <div className={`${classNames} ${isLocked ? s.lock : s.unlock}`}>
            {/* キーコントロール */}
            <Keyboard styles={styles} />
            {/* マウス コントローラー */}
            <Mouse styles={styles} />
        </div>
    );
}

export default Interface;