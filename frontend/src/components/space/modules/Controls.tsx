import React from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

const Controls: React.FC = () => {
    const { camera, gl: { domElement } } = useThree();
    return <OrbitControls args={[camera, domElement]} />
}

export default Controls;