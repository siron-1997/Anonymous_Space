import React, { useContext, useEffect } from "react";
import { VisitorContext } from "@/App";
import s from "./SessionStatus.module.css";

type Props = {
    isLocked: boolean;
}

const SessionStatus: React.FC<Props> = ({ isLocked }) => {
    const { lastMessageData } = useContext(VisitorContext);
    const styles = {
        background: "rgba(33, 37, 41, 0.8)",
        backdropFilter: "blur(8.2px)",
    };

    return (
        <div className={`fixed-top d-flex justify-content-end z-3 ${s.session_status} ${isLocked ? s.lock : s.unlock}`}>
            <div
                className="d-flex flex-column w-35 h-20 mt-5 me-5 px-5 py-4"
                style={styles}
            >
                <strong className="fs-3 text-light border-bottom border-light pb-1">Session Member</strong>
                <span className="fs-1 fw-bold text-info mt-2">{lastMessageData?.visitor_info?.length}</span>
            </div>
        </div>
    );
}

export default SessionStatus;