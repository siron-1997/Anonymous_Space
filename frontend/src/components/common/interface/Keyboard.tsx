import React from "react";
import { useKeyboardControls } from "@react-three/drei";

type Props = {
    styles: { transition: string; }
}

const Keyboard: React.FC<Props> = ({ styles }) => {
    const forward = useKeyboardControls((state) => state.forward),
          backward = useKeyboardControls((state) => state.backward),
          leftward = useKeyboardControls((state) => state.leftward),
          rightward = useKeyboardControls((state) => state.rightward),
          jump = useKeyboardControls((state) => state.jump);

    const classNames = "d-inline-block border border-1 border-light rounded bg-dark text-light lh-lg p-2";
    const keySize = { width: 75, height: 55 };

    return (
        <div className="position-relative d-flex flex-column gap-2">
            <div>
                <span
                    className={`${classNames} ${forward ? 'opacity-100' : 'opacity-50'}`}
                    style={{ ...styles, ...keySize }}
                >
                    W /↑
                </span>
            </div>
            <div className="d-flex gap-2">
                <span
                    className={`${classNames} ${leftward ? 'opacity-100' : 'opacity-50'}`}
                    style={keySize}
                >
                    A / ←
                </span>
                <span
                    className={`${classNames} ${backward ? 'opacity-100' : 'opacity-50'}`}
                    style={{ ...styles, ...keySize }}
                >
                    S /↓
                </span>
                <span
                    className={`${classNames} ${rightward ? 'opacity-100' : 'opacity-50'}`}
                    style={{ ...styles, ...keySize }}
                >
                    D / →
                </span>
            </div>
            <div>
                <span
                    className={`${classNames} ${jump ? 'opacity-100' : 'opacity-50'} w-100`}
                    style={{ ...styles, ...keySize }}
                >
                    {/* スペース アイコン */}
                    <span className="d-inline-block bg-light" style={{ width: 50, height: 2 }} />
                </span>
            </div>
        </div>
    );
}

export default Keyboard;