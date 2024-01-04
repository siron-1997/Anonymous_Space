import React, { useEffect, useState } from "react";

type MouseMovement = {
    x: number;
    y: number;
}
type Props = {
    styles: { transition: string; }
}

const Mouse: React.FC<Props> = ({ styles }) => {
    const [mouseMovement, setMouseMovement] = useState<MouseMovement>({ x: 0, y: 0 });
    // アイコンのサイズ
    const arrowIconSize = 70,
          mouseIconSize = 165;

    const classNamesX = "d-flex align-items-center",
          classNamesY = "d-flex justify-content-center";

    // マウスの移動を監視
    const updateMouseMovement = (e: MouseEvent): void => {
        setMouseMovement({ x: e.movementX, y: e.movementY });
    }

    useEffect(() => {
        window.addEventListener("mousemove", updateMouseMovement);
        return () => {
            window.removeEventListener("mousemove", updateMouseMovement);
        }
    }, []);

    return (
        <div className="d-flex flex-column">
            {/* Arrow UP */}
            <div
                className={`${classNamesY} ${mouseMovement.y < 0 ? 'opacity-100' : 'opacity-25'}`}
                style={{ ...styles }}
            >
                <img
                    src="/images/arrow.svg"
                    alt="arrow top"
                    width={arrowIconSize}
                    height={arrowIconSize}
                    style={{ transform: `rotate(${- 90}deg)` }}
                />
            </div>
            <div className="d-flex">
                {/* Arrow Left */}
                <div
                    className={`${classNamesX} ${mouseMovement.x < 0 ? 'opacity-100' : 'opacity-25'}`}
                    style={{ ...styles }}
                >
                    <img
                        src="/images/arrow.svg"
                        alt="arrow left"
                        width={arrowIconSize}
                        height={arrowIconSize}
                        style={{ transform: `rotate(${180}deg)` }}
                    />
                </div>
                {/* Mouse */}
                <div
                    className={`${classNamesX} opacity-25`}
                    style={{ ...styles }}
                >
                    <img
                        src="/images/mouse_controller.svg"
                        alt="Mouse Controller"
                        width={mouseIconSize}
                        height={mouseIconSize}
                    />
                </div>
                {/* Arrow Right */}
                <div
                    className={`${classNamesX} ${mouseMovement.x > 0 ? 'opacity-100' : 'opacity-25'}`}
                    style={{ ...styles }}
                >
                    <img
                        src="/images/arrow.svg"
                        alt="arrow right"
                        width={arrowIconSize}
                        height={arrowIconSize}
                        style={{ transform: `rotate(${0}deg)` }}
                    />
                </div>
            </div>
            {/* Arrow Down */}
            <div
                className={`${classNamesY} ${mouseMovement.y > 0 ? 'opacity-100' : 'opacity-25'}`}
                style={{ ...styles }}
            >
                <img
                    src="/images/arrow.svg"
                    alt="arrow bottom"
                    width={arrowIconSize}
                    height={arrowIconSize}
                    style={{ transform: `rotate(${90}deg)` }}
                />
            </div>
        </div>
    );
}

export default Mouse;