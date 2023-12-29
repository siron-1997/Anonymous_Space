import React from "react";
import "bootstrap/dist/css/bootstrap.min.css";

type Props = {
    visitorCount: number;
}

const SessionStatus: React.FC<Props> = ({ visitorCount }) => {
    return (
        <div className="">
            <div className="">
                <strong>セッション人数</strong>
                <span>{visitorCount}</span>
            </div>
        </div>
    );
}

export default SessionStatus;