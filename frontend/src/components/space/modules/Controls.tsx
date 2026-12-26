import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Euler, MathUtils } from "three";

export default function Controls({ setActive }: { setActive: (value: boolean) => void }) {
    const { camera, gl } = useThree();
    useEffect(() => {
        const canvas = gl.domElement;
        const start = document.getElementById("enter-space");
        const orientation = new Euler(0, 0, 0, "YXZ");
        let active = false;
        const enable = (value: boolean) => {
            active = value;
            setActive(value);
        };
        const enter = async () => {
            // Dragging remains available if the browser declines pointer lock.
            enable(true);
            try { await canvas.requestPointerLock?.(); } catch { /* drag mode */ }
        };
        const change = () => enable(document.pointerLockElement === canvas);
        const escape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !document.pointerLockElement) enable(false);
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
            if (document.pointerLockElement === canvas) document.exitPointerLock();
        };
    }, [camera, gl, setActive]);
    return null;
}
