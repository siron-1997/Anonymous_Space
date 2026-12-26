import React, { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Clone, Html, useGLTF, useKeyboardControls } from "@react-three/drei";
import { RapierRigidBody, RigidBody, useRapier } from "@react-three/rapier";
import { Quaternion, Vector3 } from "three";
import { VisitorContext } from "@/App";
import { Pose, poseChanged, SendJsonMessage, Visitor } from "@/types/websocket";

export default function Avatars({ active }: { active: boolean }) {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);
    return <>{lastMessageData.visitor_info.map(visitor =>
        visitor.id === lastMessageData.my_id
            ? <MyAvatar key={visitor.id} send={sendJsonMessage} active={active} />
            : <Avatar key={visitor.id} visitor={visitor} />
    )}</>;
}

const Avatar = React.memo(function Avatar({ visitor }: { visitor: Visitor }) {
    const { scene } = useGLTF("/models/gltf/ghost_other.glb");
    const { position: p, quaternion: q } = visitor;
    return (
        <group name={visitor.id} position={[p.x, p.y, p.z]}>
            <Html position={[0, 0.5, 0]} center className="d-flex gap-1 fs-4 fw-bolder">
                <span className="text-primary">ID:</span>
                <span className="text-success">{visitor.id.slice(0, 8)}</span>
            </Html>
            <Clone object={scene} scale={0.1} quaternion={[q.x, q.y, q.z, q.w]} />
        </group>
    );
});

const up = new Vector3(0, 1, 0);
const MyAvatar = React.memo(function MyAvatar({ send, active }: { send: SendJsonMessage; active: boolean }) {
    const bodyRef = useRef<RapierRigidBody>(null);
    const { scene } = useGLTF("/models/gltf/ghost_me.glb");
    const [subscribe, keys] = useKeyboardControls();
    const { rapier, world } = useRapier();
    const sent = useRef<Pose | null>(null);
    const next = useRef(0);
    const motion = useMemo(() => ({
        direction: new Vector3(), impulse: new Vector3(), rotation: new Quaternion(),
    }), []);

    useEffect(() => subscribe(state => state.jump, pressed => {
        const body = bodyRef.current;
        if (!active || !pressed || !body) return;
        const ray = new rapier.Ray(body.translation(), { x: 0, y: -1, z: 0 });
        if (world.castRay(ray, 0.4, true, undefined, undefined, undefined, body)) {
            body.applyImpulse({ x: 0, y: 0.13, z: 0 }, true);
        }
    }), [active, subscribe, rapier, world]);

    useFrame(({ camera }, delta) => {
        const body = bodyRef.current;
        if (!body) return;
        const p = body.translation();
        camera.position.set(p.x, p.y + 0.35, p.z - 0.15);
        const { direction, impulse, rotation } = motion;
        camera.getWorldDirection(direction);
        const angle = Math.atan2(direction.x, direction.z) - Math.PI / 2;
        rotation.setFromAxisAngle(up, angle);
        body.setRotation(rotation, true);
        const { forward, backward, leftward, rightward } = keys();
        impulse.set(Number(forward) - Number(backward), 0, Number(rightward) - Number(leftward));
        if (active) body.applyImpulse(impulse.multiplyScalar(0.2 * delta).applyQuaternion(rotation), true);

        const now = performance.now();
        if (now < next.current) return;
        next.current = now + 100;
        const { x, y, z, w } = rotation;
        const pose = { position: { x: p.x, y: p.y, z: p.z }, quaternion: { x, y, z, w } };
        if (poseChanged(sent.current, pose) && send(pose)) sent.current = pose;
    });

    return (
        <RigidBody ref={bodyRef} colliders="cuboid" canSleep={false} friction={5}
            position={[0, 0.3, 10]} quaternion={[0, 0, 0, 1]} includeInvisible>
            <primitive object={scene} visible={false} scale={0.1} />
        </RigidBody>
    );
});
