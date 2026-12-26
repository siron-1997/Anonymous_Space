import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { createLook } from "./look";

export default function Controls({ active, setActive }: { active: boolean; setActive: (value: boolean) => void }) {
    const { camera, gl } = useThree();
    const look = useMemo(createLook, []);
    useFrame(() => {
        if (active) look.apply(camera.quaternion);
        else look.reset();
    }, -2);
    useEffect(() => {
        const canvas = gl.domElement;
        const start = document.getElementById("enter-space");
        const enter = async () => {
            // Dragging remains available if the browser declines pointer lock.
            setActive(true);
            try { await canvas.requestPointerLock?.(); } catch { /* drag mode */ }
        };
        const change = () => {
            look.reset();
            setActive(document.pointerLockElement === canvas);
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !document.pointerLockElement) setActive(false);
        };
        const move = (event: MouseEvent) => {
            if (!active || (document.pointerLockElement !== canvas && !(event.buttons & 1))) return;
            look.move(event.movementX, event.movementY);
        };
        start?.addEventListener("click", enter);
        document.addEventListener("pointerlockchange", change);
        document.addEventListener("keydown", escape);
        document.addEventListener("mousemove", move);
        window.addEventListener("blur", look.reset);
        document.addEventListener("visibilitychange", look.reset);
        return () => {
            start?.removeEventListener("click", enter);
            document.removeEventListener("pointerlockchange", change);
            document.removeEventListener("keydown", escape);
            document.removeEventListener("mousemove", move);
            window.removeEventListener("blur", look.reset);
            document.removeEventListener("visibilitychange", look.reset);
            look.reset();
        };
    }, [look, gl, active, setActive]);
    useEffect(() => () => {
        if (document.pointerLockElement === gl.domElement) document.exitPointerLock();
    }, [gl]);
    return null;
}
