import React from "react";
import { useIconSize } from "../../hooks";
import "bootstrap/dist/css/bootstrap.min.css";

const Loading: React.FC = () => {
    const iconSize: number = useIconSize(150, 150, 150);

    return (
        <div className="vw-100 vh-100">
            <div>
                <img
                    src="/images/model_viewer_loading.svg"
                    alt="loading"
                    width={iconSize}
                    height={iconSize}
                />
            </div>
        </div>
    );
}

export default Loading;