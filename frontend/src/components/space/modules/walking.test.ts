import { Vector3 } from "three";
import { walkingVelocity } from "./walking";

function walk(forward: number, right: number, rate = 60, view = new Vector3(0, 0, -1)) {
    const v = { x: 0, y: 1.25, z: 0 };
    for (let i = 0; i < rate / 10; i++) walkingVelocity(v, view, forward, right, 1 / rate);
    return v;
}

test("walking reaches cruising speed quickly and releases without sliding", () => {
    const v = walk(1, 0);
    expect(v.z).toBeLessThan(-2.4);
    expect(v.y).toBe(1.25);
    for (let i = 0; i < 8; i++) walkingVelocity(v, new Vector3(0,0,-1), 0, 0, 1/60);
    expect(v).toEqual({x:0, y:1.25, z:0});
});

test("diagonal input, camera pitch and physics step size preserve horizontal speed", () => {
    const straight = walk(1, 0);
    const diagonal = walk(1, 1);
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(-straight.z, 5);
    expect(diagonal.x).toBeCloseTo(-diagonal.z);
    const facingEast = new Vector3(0.1, 1, 0).normalize();
    expect(walk(1,0,30,facingEast).x).toBeCloseTo(-straight.z, 5);
    expect(walk(0,1,120,facingEast).z).toBeCloseTo(-straight.z, 5);
    expect(walk(-1,0).z).toBeCloseTo(-straight.z, 5);
});
