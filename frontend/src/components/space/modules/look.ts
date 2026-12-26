import { Euler, MathUtils, Quaternion } from "three";

const sensitivity = .002;
const maxSample = 256;
const maxFrame = .25;

// Keep the existing sensitivity for normal input. Reject large discontinuities
// before summing, so a single bad sample cannot cancel the rest of the turn.
export function createLook() {
    const orientation = new Euler(0, 0, 0, "YXZ");
    let x = 0, y = 0;
    function reset() {
        x = y = 0;
    }
    function move(dx: number, dy: number) {
        if (!(Math.hypot(dx, dy) <= maxSample)) return;
        x += dx;
        y += dy;
    }
    function apply(rotation: Quaternion) {
        if (!x && !y) return;
        // Bound a backlog after a slow frame without queuing any delayed spin.
        const scale = Math.min(sensitivity, maxFrame / Math.hypot(x, y));
        orientation.setFromQuaternion(rotation);
        orientation.y -= x * scale;
        orientation.x = MathUtils.clamp(orientation.x - y * scale, -1.55, 1.55);
        rotation.setFromEuler(orientation);
        reset();
    }
    return { move, apply, reset };
}
