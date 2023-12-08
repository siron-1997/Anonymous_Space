import React, { useEffect } from "react";
import { useIconSize, useWindowSize } from "../../hooks";
import { disableScroll } from "../../utils";
import "bootstrap/dist/css/bootstrap.min.css";

type Props = {
    isLoading: boolean;
}

const ModelViewerLoading: React.FC<Props> = ({ isLoading }) => {
    const iconSize: number = useIconSize(150, 150, 150);
    const { height } = useWindowSize();

    useEffect(() => {
        const cleanup = disableScroll(isLoading);
        return () => {
            cleanup();
        }
    }, [isLoading, height]);

    return (
        <div className="vw-100 vh-100" style={{ display: isLoading ? 'flex' : 'none' }}>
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

export default ModelViewerLoading;