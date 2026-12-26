import { MathUtils, Quaternion, Vector3 } from "three";
import type { Pose } from "@/types/websocket";
import { worldOf } from "../../passage/travel";

// The browser and server both tick at ~10 Hz, independently. The server
// sometimes skips a tick. Buffer two ticks plus a small jitter allowance.
const interval = 100;
const jitter = 20;
export const playbackDelay = 2 * interval + jitter;

function snapshot(pose: Pose, time: number) {
    const { position: p, quaternion: q } = pose;
    return { time, position: new Vector3(p.x,p.y,p.z), rotation: new Quaternion(q.x,q.y,q.z,q.w).normalize() };
}

export function createRemoteMotion() {
    const history: ReturnType<typeof snapshot>[] = [];

    function receive(pose: Pose, now: number) {
        const last = history.at(-1);
        const next = snapshot(pose, now);
        if (last) {
            // Never fly across the map after a portal crossing or a respawn.
            if (worldOf(last.position) !== worldOf(next.position) ||
                last.position.distanceToSquared(next.position) > 1.5 ** 2) {
                history.length = 0;
            } else if (now - last.time > playbackDelay + jitter) {
                // Stationary visitors don't transmit. Start the next step from rest.
                history.length = 0;
                last.time = now - interval;
                history.push(last);
            } else {
                // Absorb small variations in arrival time without accumulating drift.
                next.time = MathUtils.clamp(last.time + Math.round((now - last.time) / interval) * interval,
                    now - jitter, now + jitter);
            }
        }
        history.push(next);
        if (history.length > 6) history.shift();
    }

    function sample(now: number, position: Vector3, rotation: Quaternion) {
        const time = now - playbackDelay;
        while (history.length > 1 && history[1].time <= time) history.shift();
        const [a,b] = history;
        if (!a) return;
        if (!b || time <= a.time) {
            position.copy(a.position);
            rotation.copy(a.rotation);
            return;
        }
        const t = (time - a.time) / (b.time - a.time);
        position.lerpVectors(a.position,b.position,t);
        rotation.slerpQuaternions(a.rotation,b.rotation,t);
    }
    return { receive, sample };
}
