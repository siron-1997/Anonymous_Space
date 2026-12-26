import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Euler, MathUtils } from "three";

export default function Controls({ active, setActive }: { active: boolean; setActive: (value: boolean) => void }) {
    const { camera, gl } = useThree();
    useEffect(() => {
        const canvas = gl.domElement;
        const start = document.getElementById("enter-space");
        const orientation = new Euler(0, 0, 0, "YXZ");
        const enter = async () => {
            // Dragging remains available if the browser declines pointer lock.
            setActive(true);
            try { await canvas.requestPointerLock?.(); } catch { /* drag mode */ }
        };
        const change = () => setActive(document.pointerLockElement === canvas);
        const escape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !document.pointerLockElement) setActive(false);
        };
        const move = (event: MouseEvent) => {
            if (!active || (document.pointerLockElement !== canvas && !(event.buttons & 1))) return;
            orientation.setFromQuaternion(camera.quaternion);
            orientation.y -= event.movementX * 0.002;
            orientation.x = MathUtils.clamp(orientation.x - event.movementY * 0.002, -1.55, 1.55);
            camera.quaternion.setFromEuler(orientation);
        };
        start?.addEventListener("click", enter);
        document.addEventListener("pointerlockchange", change);
        document.addEventListener("keydown", escape);
        document.addEventListener("mousemove", move);
        return () => {
            start?.removeEventListener("click", enter);
            document.removeEventListener("pointerlockchange", change);
            document.removeEventListener("keydown", escape);
            document.removeEventListener("mousemove", move);
        };
    }, [camera, gl, active, setActive]);
    useEffect(() => () => {
        if (document.pointerLockElement === gl.domElement) document.exitPointerLock();
    }, [gl]);
    return null;
}
