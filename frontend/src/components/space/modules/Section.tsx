import React from "react";
import { MathUtils } from "three";
import { Float, useTexture } from "@react-three/drei";

const Section: React.FC = () => {
    const sign = useTexture("/welcome.svg");
    return (
        <Float>
            <mesh position={[-8, 4, 2]} rotation={[0, MathUtils.degToRad(35), 0]}>
                <planeGeometry args={[6, 3]} />
                <meshBasicMaterial map={sign} transparent depthWrite={false} toneMapped={false} />
            </mesh>
        </Float>
    );
};

export default React.memo(Section);
