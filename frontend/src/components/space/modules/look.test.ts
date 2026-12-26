import { Euler, Quaternion } from "three";
import { createLook } from "./look";

it("keeps normal sensitivity across an isolated mouse jump", () => {
    const look = createLook(), rotation = new Quaternion();
    look.move(8, -2);
    look.move(800, 30);
    look.move(NaN, 0);
    look.move(-3, 4);
    look.apply(rotation);
    const expected = new Quaternion().setFromEuler(new Euler(-.004, -.01, 0, "YXZ"));
    expect(rotation.angleTo(expected)).toBeCloseTo(0);
});

it("bounds bursts in one frame without drifting into the next frame", () => {
    const look = createLook(), rotation = new Quaternion();
    for (let i = 0; i < 30; i++) look.move(40, -30);
    look.apply(rotation);
    const angle = rotation.angleTo(new Quaternion());
    expect(angle).toBeGreaterThan(.2);
    expect(angle).toBeLessThan(.251);
    const stopped = rotation.clone();
    look.apply(rotation);
    expect(rotation.equals(stopped)).toBe(true);
});

it("drops pending input on reset and follows the new heading after a crossing", () => {
    const look = createLook(), rotation = new Quaternion();
    look.move(90, 20);
    look.reset();
    rotation.setFromEuler(new Euler(0, Math.PI/2, 0, "YXZ"));
    look.move(10, 0);
    look.apply(rotation);
    const expected = new Quaternion().setFromEuler(new Euler(0, Math.PI/2-.02, 0, "YXZ"));
    expect(rotation.angleTo(expected)).toBeCloseTo(0);
});
