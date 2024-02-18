import React from "react";
import { BufferGeometry, BufferAttribute, PointsMaterial, Points } from "three";
import { useIsIos } from "@/hooks";
import { TimePoint } from "@/types/weather";

type Props = {
    amount: number;
    timePoint: TimePoint;
}

const Star: React.FC<Props> = ({ amount, timePoint }) =>  {
    const isIos = useIsIos();
    const starCount: number = 9500;
    const starGeom: BufferGeometry = new BufferGeometry();
    const positions: Float32Array = new Float32Array(starCount * 3);

    for (let i: number = 0; i < starCount * 3; i += 3) {
        positions[i] = Math.random() * 400 - 200;
        positions[i + 1] = Math.random() * 10 + 30;
        positions[i + 2] = Math.random() * 500 - 250;
    }

    starGeom.setAttribute("position", new BufferAttribute(positions, 3));

    const starMaterial: PointsMaterial = new PointsMaterial({
        color: "#FFFFFF",
        size: timePoint === "lunch" ? 0 : 0.35,
        transparent: false,
        opacity: isIos ? 100 - amount :  timePoint === "night" ? 1 - (amount / 100) : timePoint === "evening" ? 0.4 : 0,
        fog: false
    });

    const star: Points = new Points(starGeom, starMaterial);
    star.name = "star";
    star.frustumCulled = false;

    return (
        <group>
            <primitive object={star} />
        </group>
    );
}

export default React.memo(Star);