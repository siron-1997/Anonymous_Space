import React from "react";
import s from "./PointerLockCard.module.css";

type Props = {
    isLocked: boolean;
}

const PointerLockCard: React.FC<Props> = ({ isLocked }) => {
    const classNames = "fixed-top justify-content-center align-items-center vw-100 vh-100 z-1"
    const iconSize = 50;

    return (
        <div className={`${classNames} ${isLocked ? s.lock : s.unlock} ${s.pointer_lock_card}`}>
            <div className="container d-flex justify-content-center align-items-center">
                <div className={`w-75 h-40 ${s.card}`}>
                    <p className="text-light">WASD で移動・マウスまたはドラッグで視点変更・Esc で戻る</p>
                    <div className="d-flex justify-content-center align-items-center">
                        <img
                            src="/images/arrow.svg"
                            alt="<"
                            width={iconSize}
                            height={iconSize}
                            style={{ transform: `rotate(${180}deg)` }}
                        />
                        <button id="enter-space" className={`btn border-0 fw-bold fs-1 text-white ${s.start}`}>Start</button>
                        <img
                            src="/images/arrow.svg"
                            alt="<"
                            width={iconSize}
                            height={iconSize}
                            style={{ transform: `rotate(${0}deg)` }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default PointerLockCard;
