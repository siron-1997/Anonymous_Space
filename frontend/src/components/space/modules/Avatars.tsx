import React, { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Clone, Html, useGLTF, useKeyboardControls } from "@react-three/drei";
import { RapierRigidBody, RigidBody, useRapier } from "@react-three/rapier";
import { Quaternion, Vector3 } from "three";
import { VisitorContext } from "@/App";
import { Pose, poseChanged, SendJsonMessage, Visitor } from "@/types/websocket";
import { Effects } from "../../cinema/effects";
import { makeProjection, placePlayer, screen, terminal } from "../../cinema/projection";

type View = {
    active: boolean;
    surface: React.RefObject<HTMLDivElement | null>;
    display: React.RefObject<HTMLDivElement | null>;
    setNear: (value: boolean) => void;
};

export default function Avatars(view: View) {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);
    return <>{lastMessageData.visitor_info.map(visitor =>
        visitor.id === lastMessageData.my_id
            ? <MyAvatar key={visitor.id} send={sendJsonMessage} {...view} />
            : <React.Suspense key={visitor.id} fallback={null}><Avatar visitor={visitor} /></React.Suspense>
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
const MyAvatar = React.memo(function MyAvatar({ send, active, display, surface, setNear }: View & { send: SendJsonMessage }) {
    const fx = useContext(Effects);
    const nextAudio = useRef(0);
    const project = useMemo(makeProjection, []);
    const previousLook = useRef<Quaternion | null>(null);
    const near = useRef(false);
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

    useFrame(({ camera, size }, delta) => {
        const body = bodyRef.current;
        if (!body) return;
        const p = body.translation();
        const nearby = Math.hypot(p.x - terminal.x, p.z - terminal.z) <= 3;
        if (nearby !== near.current) {
            near.current = nearby;
            setNear(nearby);
        }
        const target = display.current?.getBoundingClientRect();
        if (target && "fov" in camera) {
            // Match the physical 3D screen to the unobstructed, native iframe viewport.
            previousLook.current ??= camera.quaternion.clone();
            const rect = target;
            const scale = screen.width / Math.max(1, rect.width);
            const distance = size.height * scale / (2 * Math.tan(camera.fov * Math.PI / 360));
            camera.quaternion.identity();
            camera.position.set(screen.x + (size.width/2 - rect.left - rect.width/2) * scale,
                screen.y + (rect.top + rect.height/2 - size.height/2) * scale, screen.z + distance);
        } else {
            if (previousLook.current) camera.quaternion.copy(previousLook.current);
            previousLook.current = null;
            camera.position.set(p.x, p.y + 0.35, p.z - 0.15);
        }
        if (surface.current && "fov" in camera) {
            placePlayer(surface.current, camera, size, target, active, project);
        }
        const { direction, impulse, rotation } = motion;
        camera.getWorldDirection(direction);
        const now = performance.now();
        if (now >= nextAudio.current) {
            nextAudio.current = now + 80;
            const eye = { x: p.x, y: p.y + 0.35, z: p.z };
            const dx = screen.x-eye.x, dy = screen.y-eye.y, dz = screen.z-eye.z;
            const d = Math.hypot(dx,dy,dz);
            const blocked = d > 0.5 && !!surface.current && !!world.castRay(
                new rapier.Ray(eye, { x: dx/d, y: dy/d, z: dz/d }), d-0.3,
                true, undefined, undefined, undefined, body);
            fx.update(eye.x, eye.y, eye.z, Math.atan2(-direction.x, -direction.z), blocked);
        }
        const angle = Math.atan2(direction.x, direction.z) - Math.PI / 2;
        rotation.setFromAxisAngle(up, angle);
        body.setRotation(rotation, true);
        const { forward, backward, leftward, rightward } = keys();
        impulse.set(Number(forward) - Number(backward), 0, Number(rightward) - Number(leftward));
        if (active) body.applyImpulse(impulse.multiplyScalar(0.2 * delta).applyQuaternion(rotation), true);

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
