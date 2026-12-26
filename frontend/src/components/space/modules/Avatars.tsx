import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Clone, Html, useGLTF, useKeyboardControls } from "@react-three/drei";
import { CapsuleCollider, RapierRigidBody, RigidBody, useAfterPhysicsStep, useBeforePhysicsStep, useRapier } from "@react-three/rapier";
import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { VisitorContext } from "@/App";
import { Position, Pose, poseChanged, SendJsonMessage, Visitor } from "@/types/websocket";
import { Effects } from "../../cinema/effects";
import { Navigation } from "../../passage/Navigation";
import { advanceDoor, crossed, dialId, gateOf, guideStep, rise, lakeGate, linked, passable, reach, through, turnThrough, worldOf } from "../../passage/travel";
import { createRemoteMotion } from "./remoteMotion";
import { walkingVelocity } from "./walking";
import { frameScreen, makeProjection, placePlayer, screen, sightVolume, terminal } from "../../cinema/projection";

type View = {
    active: boolean;
    surface: React.RefObject<HTMLDivElement | null>;
    display: React.RefObject<HTMLDivElement | null>;
    setNear: (value: boolean) => void;
};

export default function Avatars(view: View) {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);
    return <MyAvatar key={lastMessageData.my_id} send={sendJsonMessage} {...view} />;
}

// Cinema visibility and avatar rendering must use the same displayed position.
const AvatarPositions = React.createContext(new Map<string, Vector3>());
export function DisplayedAvatars({children}: React.PropsWithChildren) {
    const positions = useMemo(() => new Map<string, Vector3>(), []);
    return <AvatarPositions.Provider value={positions}>{children}</AvatarPositions.Provider>;
}

export function OtherAvatars({ world }: { world:number }) {
    const { lastMessageData: room } = useContext(VisitorContext);
    return <>{room.visitor_info.map(visitor =>
        visitor.id !== room.my_id && worldOf(visitor.position) === world &&
        <React.Suspense key={visitor.id} fallback={null}><Avatar visitor={visitor} /></React.Suspense>
    )}</>;
}

// Keep the embedded player's line-of-sight check consistent with near-camera hiding.
function visibleAvatar(eye: Position, p: Position) {
    const dx = eye.x - p.x, dz = eye.z - p.z;
    return dx*dx + dz*dz > 0.32**2 || Math.abs(eye.y - p.y - 0.13) > 0.38;
}

// The ghost has separate White (cloth) and Black (face) materials. Keep
// the GLTF cache untouched and brighten the silhouette without a light pass.
function glow(shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) {
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `
        #include <emissivemap_fragment>
        float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        totalEmissiveRadiance *= 1.0 + 1.6 * rim * rim;
    `);
}

function phosphor() {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d")!;
    const gradient=ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,"white");
    gradient.addColorStop(.45,"#ffffff99");
    gradient.addColorStop(1,"#ffffff00");
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,64,64);
    return new CanvasTexture(canvas);
}

const Ghost = React.memo(function Ghost() {
    const { scene } = useGLTF("/models/gltf/ghost_other.glb");
    const halo=useMemo(phosphor,[]);
    useEffect(()=>()=>halo.dispose(),[halo]);
    return <>
        <sprite position-y={.125} scale={[.57,.84,1]}>
            <spriteMaterial map={halo} color="#72ffdc" blending={AdditiveBlending} transparent
                opacity={.22} depthWrite={false} toneMapped={false}/>
        </sprite>
        <Clone object={scene} scale={0.1} inject={node =>
        node instanceof Mesh && node.material.name === "White"
            ? <meshStandardMaterial color={node.material.color} side={node.material.side}
                roughness={node.material.roughness} emissive="#78ffda"
                emissiveIntensity={.44} onBeforeCompile={glow} />
            : null
        } />
    </>;
});

const Avatar = React.memo(function Avatar({ visitor }: { visitor: Visitor }) {
    const positions = useContext(AvatarPositions);
    const motion = useMemo(createRemoteMotion, []);
    const avatar = useRef<Group>(null);
    const label = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        positions.set(visitor.id, avatar.current!.position);
        return () => { positions.delete(visitor.id); };
    }, [positions, visitor.id]);
    useLayoutEffect(() => {
        motion.receive(visitor, performance.now());
    }, [visitor, motion]);
    // Update before the cinema occlusion test, name tags and portal passes.
    useFrame(() => {
        const group = avatar.current!;
        motion.sample(performance.now(), group.position, group.quaternion);
    }, -1);
    useFrame(({ camera }) => {
        const p = avatar.current!.position;
        // Several visitors can spawn at the same point. Don't put the camera inside a ghost.
        const visible = visibleAvatar(camera.position, p);
        if (avatar.current && avatar.current.visible !== visible) {
            avatar.current.visible = visible;
        }
        if (label.current) label.current.style.visibility =
            visible && worldOf(camera.position) === worldOf(p) ? "visible" : "hidden";
    });
    return (
        <group ref={avatar} name={visitor.id}>
            <Html ref={label} position={[0, 0.5, 0]} center className="d-flex gap-1 fs-4 fw-bolder">
                <span className="text-primary">ID:</span>
                <span className="text-success">{visitor.id.slice(0, 8)}</span>
            </Html>
            <Ghost />
        </group>
    );
});

const start: [number, number, number] = [-1.9, 0.3, 7.75];
const up = new Vector3(0, 1, 0);
const origin = new Vector3();
const identity = new Quaternion();
const MyAvatar = React.memo(function MyAvatar({ send, active, display, surface, setNear }: View & { send: SendJsonMessage }) {
    const positions = useContext(AvatarPositions);
    const fx = useContext(Effects);
    const travel = useContext(Navigation);
    const route = useRef({ gate:lakeGate, near:false });
    const { lastMessageData: room } = useContext(VisitorContext);
    const nextAudio = useRef(0);
    const project = useMemo(makeProjection, []);
    const previousLook = useRef<Quaternion | null>(null);
    const near = useRef(false);
    const bodyRef = useRef<RapierRigidBody>(null);
    const camera = useThree(state => state.camera);
    useLayoutEffect(() => {
        camera.position.set(start[0], 0.5, start[2]);
        camera.lookAt(screen.x, 1.16, screen.z);
    }, [camera]);
    const [subscribe, keys] = useKeyboardControls();
    const { rapier, world } = useRapier();
    const ghost = useMemo(() => new rapier.Capsule(0.13, 0.14), [rapier]);
    const sent = useRef<Pose | null>(null);
    const next = useRef(0);
    const motion = useMemo(() => ({
        direction: new Vector3(), rotation: new Quaternion(), before: new Vector3(),
    }), []);

    useEffect(() => subscribe(state => state.jump, pressed => {
        const body = bodyRef.current;
        if (!active || !pressed || !body) return;
        const ray = new rapier.Ray(body.translation(), { x: 0, y: -1, z: 0 });
        const velocity = body.linvel();
        if (velocity.y <= 0.1 && world.castRay(ray, 0.21, true, undefined, undefined, undefined, body)) {
            velocity.y = 3.55;
            body.setLinvel(velocity, true);
        }
    }), [active, subscribe, rapier, world]);

    useBeforePhysicsStep(physics => {
        const body = bodyRef.current;
        if (!body) return;
        const pos = body.translation();
        motion.before.set(pos.x, pos.y, pos.z);
        const gate = gateOf(pos);
        travel.progress.forEach((progress,id)=>{
            travel.progress[id] = advanceDoor(progress, id===dialId ? !!room.dial?.open : !!room.doors?.[id], pos, physics.timestep, gate.id===id && linked(gate,travel.destination));
        });
        const { forward, backward, leftward, rightward } = keys();
        camera.getWorldDirection(motion.direction);
        const velocity = walkingVelocity(body.linvel(), motion.direction,
            active ? Number(forward) - Number(backward) : 0,
            active ? Number(rightward) - Number(leftward) : 0, physics.timestep);
        if (active && linked(gate,travel.destination) && travel.progress[gate.id] >= passable && (forward || backward) && !leftward && !rightward)
            guideStep(pos, velocity, physics.timestep);
        body.setLinvel(velocity, true);
    });

    useAfterPhysicsStep(() => {
        const body = bodyRef.current;
        if (!body || !active) return;
        const gate = gateOf(motion.before);
        const current = body.translation();
        if (!linked(gate,travel.destination) || travel.progress[gate.id] < passable || !crossed(motion.before, current, gate)) return;
        const turn = turnThrough(gate,travel.destination);
        const v = body.linvel();
        body.setTranslation(through(current, gate, undefined, travel.destination), true);
        body.setLinvel(new Vector3(v.x, v.y, v.z).applyAxisAngle(up, turn), true);
        camera.rotateOnWorldAxis(up, turn);
        next.current = 0;
    });

    useFrame(({ size }) => {
        const body = bodyRef.current;
        if (!body) return;
        const p = body.translation();
        // Recover if the avatar falls beyond the terrain before reporting an invalid pose.
        if (p.y < -8) {
            body.setLinvel({ x: 0, y: 0, z: 0 }, true);
            body.setTranslation({ x: start[0], y: start[1], z: start[2] }, true);
            return;
        }
        const gate = gateOf(p);
        const close = Math.hypot(gate.x-p.x, gate.z-p.z) <= reach;
        if (travel.requested && active && !display.current) {
            travel.requested = false;
            if (close) {
                if (gate.id===dialId && room.dial && !room.dial.closing && linked(gate,travel.destination))
                    send({type:"dial", destination:travel.destination, open:!room.dial.open});
                else if (room.doors?.[gate.id] !== undefined)
                    send({type:"door", gate:gate.id, open:!room.doors[gate.id]});
            } else {
                camera.position.set(p.x, p.y + 0.35, p.z);
                camera.lookAt(gate.x, gate.y + rise(gate)/2, gate.z);
            }
        }
        const city = gate.world!==0;
        if (route.current.gate !== gate || route.current.near !== close) {
            route.current = {gate, near:close};
            travel.update(route.current);
        }
        const nearby = Math.hypot(p.x - terminal.x, p.z - terminal.z) <= (near.current ? 1.6 : 1.4);
        if (nearby !== near.current) {
            near.current = nearby;
            setNear(nearby);
        }
        const target = display.current?.getBoundingClientRect();
        if (target && "fov" in camera) {
            // Match the physical 3D screen to the unobstructed, native iframe viewport.
            previousLook.current ??= camera.quaternion.clone();
            frameScreen(camera, size.width, size.height, target);
        } else {
            if (previousLook.current) camera.quaternion.copy(previousLook.current);
            previousLook.current = null;
            camera.position.set(p.x, p.y + 0.35, p.z);
        }
        if (surface.current && "fov" in camera) {
            placePlayer(surface.current, camera, size, target, active && !city, project, () => {
                // An embedded player cannot be split around foreground geometry.
                const volume = new rapier.ConvexPolyhedron(sightVolume(camera.position));
                if (world.intersectionWithShape(origin, identity, volume,
                    undefined, undefined, undefined, body)) return true;
                // Other visitors are rendered without physics bodies.
                return room.visitor_info.some(visitor => {
                    const p = positions.get(visitor.id) ?? visitor.position;
                    return visitor.id !== room.my_id && visibleAvatar(camera.position, p) &&
                        volume.intersectsShape(origin, identity, ghost, {x:p.x, y:p.y+0.13, z:p.z}, identity);
                });
            });
        }
        const { direction, rotation } = motion;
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

        if (now < next.current) return;
        next.current = now + 100;
        const { x, y, z, w } = rotation;
        const pose = { position: { x: p.x, y: p.y, z: p.z }, quaternion: { x, y, z, w } };
        if (poseChanged(sent.current, pose) && send(pose)) sent.current = pose;
    });

    return (
        <RigidBody ref={bodyRef} ccd colliders={false} lockRotations canSleep={false} position={start}>
            <CapsuleCollider args={[0.13, 0.14]} position={[0, 0.126, 0]} friction={0} />
        </RigidBody>
    );
});
