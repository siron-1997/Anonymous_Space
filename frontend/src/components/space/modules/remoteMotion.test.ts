import { Quaternion, Vector3 } from "three";
import { createRemoteMotion, playbackDelay } from "./remoteMotion";

const pose = (x: number, yaw = 0) => ({
    position: { x, y: .15, z: 1 },
    quaternion: { x: 0, y: Math.sin(yaw/2), z: 0, w: Math.cos(yaw/2) },
});

function observer() {
    const motion = createRemoteMotion();
    const position = new Vector3(), rotation = new Quaternion();
    function at(ms: number) {
        motion.sample(ms, position, rotation);
        return position.x;
    }
    return { at, rotation, receive: motion.receive };
}

it.each([30,60,120])("fills the frames between 10 Hz updates at %i fps", fps => {
    const { receive, at } = observer();
    let i = 0;
    for (let frame = 0; frame <= fps; frame++) {
        const t = 1000 * frame / fps;
        while (i * 100 + (i%2)*15 <= t) {
            receive(pose(i * .265), i * 100 + (i%2)*15);
            i++;
        }
        expect(at(t)).toBeCloseTo(Math.max(0, t - playbackDelay) * .00265, 5);
    }
});

it("keeps walking through a missed server tick with 15 ms of jitter", () => {
    const { receive, at } = observer();
    receive(pose(0), 0);
    receive(pose(.265), 100);
    for (let now = 300; now <= 500; now+=5) {
        if (now === 315) receive(pose(.795), now);
        expect(at(now)).toBeCloseTo((now - playbackDelay)*.00265, 5);
    }
});

it("turns via the shortest arc even across the +/- pi boundary", () => {
    const { receive, at, rotation } = observer();
    receive(pose(0, Math.PI-.2), 0);
    receive(pose(.26, -Math.PI+.2), 100);
    expect(at(playbackDelay+50)).toBeCloseTo(.13);
    expect(Math.abs(rotation.y)).toBeCloseTo(1);
    expect(rotation.length()).toBeCloseTo(1);
});

it("holds the last position when stopped and resumes without replaying the pause", () => {
    const { receive, at } = observer();
    receive(pose(1), 0);
    receive(pose(1.2), 100);
    expect(at(playbackDelay+80)).toBeCloseTo(1.16);
    expect(at(playbackDelay+100)).toBeCloseTo(1.2);
    expect(at(9000)).toBeCloseTo(1.2);
    receive(pose(1.4), 10000);
    expect(at(10000)).toBeCloseTo(1.2);
    expect(at(10000+playbackDelay-50)).toBeCloseTo(1.3);
    expect(at(10000+playbackDelay)).toBeCloseTo(1.4);
});

it("does not interpolate through a portal or a respawn", () => {
    const { receive, at } = observer();
    receive(pose(-2), 0);
    expect(at(0)).toBe(-2);
    receive(pose(140), 100);
    expect(at(100)).toBe(140);
    receive(pose(147), 200);
    expect(at(200)).toBe(147);
});
