import type { Vector3 } from "three";

const speed = 2.65;

// Run at the physics timestep so a slow render frame doesn't change input response.
// Preserve vertical velocity for gravity, slopes and jumping.
export function walkingVelocity(velocity: {x: number; y: number; z: number}, view: Vector3,
    forward: number, right: number, dt: number) {
    const moving = forward !== 0 || right !== 0;
    const length = Math.hypot(view.x, view.z) * Math.hypot(forward, right);
    const scale = length > 0 ? speed / length : 0;
    const vx = (forward * view.x - right * view.z) * scale;
    const vz = (forward * view.z + right * view.x) * scale;
    const blend = 1 - Math.exp(-(moving ? 28 : 44) * dt);
    velocity.x += (vx - velocity.x) * blend;
    velocity.z += (vz - velocity.z) * blend;
    if (!moving && Math.hypot(velocity.x, velocity.z) < 0.01) velocity.x = velocity.z = 0;
    return velocity;
}
