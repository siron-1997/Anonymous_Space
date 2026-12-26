import React from "react";
import s from "./Layout.module.css";

type Props = {
    isLocked: boolean;
}

const Header: React.FC<Props> = ({ isLocked }) => {
    const classNames = `fixed-top d-flex w-100 z-3 ${s.header} ${isLocked ? s.header_lock : s.header_unlock}`

    return (
        <header className={classNames}>
            <div className="container d-flex justify-content-between align-items-center h-6">
                {/* ロゴ */}
                <div className="d-flex justify-content-center align-items-center text-align-center h-100">
                    <a href="/" className="fs-1 text-light text-decoration-none lh-sm">Anonymous Space</a>
                </div>
                {/* メニュー */}
                <div className="d-flex justify-content-center align-items-center h-100">
                    <img src="/images/menu.svg" alt="menu" width={55} height={55} />
                </div>
            </div>
        </header>
    );
}

export default Header;
