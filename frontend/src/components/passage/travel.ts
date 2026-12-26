import { Camera, PerspectiveCamera, Plane, Vector3, Vector4 } from "three";
import type { Position } from "@/types/websocket";

export const cityX=140;
export const volcanoX=260;
export const islandX=380;
export const worldNames=["湖畔","灯街","火山","夕暮れの孤島"];
type Anchor = Position & { yaw:number; world:number };
export type Gate = Anchor & { id:number };
export const lakeGate:Gate={ x:-2.4, y:.021, z:11.42, yaw:3.006, world:0, id:0 };
export const cityGate:Gate={ x:cityX, y:0, z:6, yaw:Math.PI, world:1, id:0 };
export const pairs: [Gate,Gate][] = [
    [lakeGate, cityGate],
    [{x:cityX+7,y:0,z:-1.82,yaw:-Math.PI/2,world:1,id:1},
        {x:volcanoX,y:0,z:3,yaw:Math.PI,world:2,id:1}],
    [{x:cityX-7,y:0,z:-1.82,yaw:Math.PI/2,world:1,id:2},
        {x:islandX,y:0,z:3,yaw:Math.PI,world:3,id:2}],
];
export const dialId=pairs.length;
export const lakeArch:Gate={x:-5.25,y:.052,z:10.25,yaw:2.212,world:0,id:dialId};
// The arch projects into these locations without creating a return door.
const arrivals:Record<number,Anchor> = {
    1:{x:141.05,y:0,z:8.7,yaw:Math.PI,world:1},
    2:{x:258,y:0,z:2.25,yaw:2.68,world:2},
    3:{x:378,y:0,z:2.25,yaw:2.68,world:3},
};
export const archWidth=.58, archHeight=.88;
export const span=(gate:Gate)=>gate.id===dialId ? archWidth : width;
export const rise=(gate:Gate)=>gate.id===dialId ? archHeight : height;
export const gates = [...pairs.flat(), lakeArch];
export const width = .40, height = .78;
export const worldOf = (p:Position) => p.x<70 ? 0 : p.x<200 ? 1 : p.x<320 ? 2 : 3;
export const exitOf = (gate:Gate, destination=1):Anchor => {
    if (gate.id===dialId) return arrivals[destination];
    const [a,b]=pairs[gate.id];
    return gate.world===a.world ? b : a;
};
const byWorld = worldNames.map((_,world)=>gates.filter(g=>g.world===world));
// The exit is coincident with the viewer's doorway. Keep every other
// physical door in the destination, including closed ones and their lights.
const beyond = new Map<Anchor,Gate[]>(gates.map(exit => {
    return [exit, byWorld[exit.world].filter(other => other !== exit)];
}));
export const doorsIn = (world:number) => byWorld[world];
export const doorsBeyond = (gate:Gate,destination=1) => {
    const exit=exitOf(gate,destination);
    return beyond.get(exit) ?? doorsIn(exit.world);
};
const d2 = (p:Position,g:Gate) => (p.x-g.x)**2+(p.z-g.z)**2;
export const gateOf = (p:Position) => byWorld[worldOf(p)].reduce((a,b)=>d2(p,a)<=d2(p,b)?a:b);
export const turnThrough = (gate: Gate,destination=1) => exitOf(gate,destination).yaw + Math.PI - gate.yaw;

export function relative(p: Position, gate: Gate) {
    const dx = p.x - gate.x, dz = p.z - gate.z;
    const c = Math.cos(gate.yaw), s = Math.sin(gate.yaw);
    return { x: dx*c - dz*s, y: p.y-gate.y, z: dx*s + dz*c };
}

export function worldPoint(p: Position, gate: Anchor, out = new Vector3()) {
    const c = Math.cos(gate.yaw), s = Math.sin(gate.yaw);
    return out.set(gate.x + p.x*c + p.z*s, gate.y+p.y, gate.z - p.x*s + p.z*c);
}

export function through(p: Position, gate: Gate, out = new Vector3(), destination=1) {
    const local = relative(p, gate);
    return worldPoint({ x: -local.x, y: local.y, z: -local.z }, exitOf(gate,destination), out);
}

export const passable = .84;
export const reach = 1.4;

export function advanceDoor(progress:number, open:boolean, p:Position, dt:number, protect=true) {
    if (open) return Math.min(1, progress + dt/.48);
    const gate=gateOf(p), local=relative(p,gate);
    // Wait for the avatar to clear the threshold before latching.
    if (protect && progress>=passable && Math.abs(local.x)<span(gate)/2+.14 && Math.abs(local.z)<.19)
        return progress;
    return Math.max(0, progress - dt/.48);
}

// Gently centre a forward approach on the narrow opening. Leave strafing,
// walking past the frame, and moving out of a doorway untouched.
export function guideStep(p:Position, v:Position, dt:number) {
    const gate=gateOf(p);
    const a=relative(p,gate), width=span(gate), height=rise(gate);
    if (Math.abs(a.z)>.56 || a.y>height-.36) return;
    const c=Math.cos(gate.yaw), s=Math.sin(gate.yaw);
    const forward=v.x*s+v.z*c;
    if (a.z*forward>=0 || Math.abs(forward)<.2) return;
    const lateral=v.x*c-v.z*s;
    const miss=a.x-lateral*a.z/forward;
    if (Math.abs(miss)>width/2 || Math.abs(a.x)>width/2+.04) return;
    const correction=Math.max(-1.25,Math.min(1.25,-miss/Math.max(dt,Math.abs(a.z/forward))));
    v.x+=correction*c;
    v.z-=correction*s;
}

// Interpolate the crossing at the plane, even if the avatar moves diagonally.
export function crossed(before: Position, after: Position, gate: Gate) {
    const a = relative(before, gate), b = relative(after, gate);
    if (a.z === b.z || (a.z > 0) === (b.z > 0)) return false;
    const t = a.z / (a.z - b.z);
    const x = a.x + t*(b.x-a.x), y = a.y + t*(b.y-a.y);
    return Math.abs(x) <= span(gate)/2 - 0.125 && y >= -0.02 && y < rise(gate) - 0.36;
}

// Match the viewer's projection pixel for pixel, even when a tiny part of the
// opening fills the screen. Cut away everything on the eye side of the exit.
export function frameGate(camera: PerspectiveCamera, viewer: Camera, gate: Gate, clip: Plane, destination=1) {
    const exit = exitOf(gate,destination);
    const side = relative(viewer.position,gate).z >= 0 ? 1 : -1;
    through(viewer.position,gate,camera.position,destination);
    camera.quaternion.copy(viewer.quaternion);
    camera.rotateOnWorldAxis(up,turnThrough(gate,destination));
    camera.projectionMatrix.copy(viewer.projectionMatrix);
    camera.projectionMatrixInverse.copy(viewer.projectionMatrixInverse);
    camera.updateMatrixWorld();
    const x = Math.sin(exit.yaw)*side, z = Math.cos(exit.yaw)*side;
    clip.setComponents(x,0,z,-x*exit.x-z*exit.z);
}
const up = new Vector3(0,1,0);

export function previewSize(w: number,h: number) {
    const scale = Math.min(1, Math.sqrt(2560*1440/(w*h)),4096/Math.max(w,h));
    return [Math.max(1,Math.round(w*scale)), Math.max(1,Math.round(h*scale))];
}

// Clip the opening to the eye's near plane before finding the screen bounds.
// One fixed buffer, no reallocations while walking. Only shade visible pixels.
export function makeScissor() {
    const corners = [new Vector3(),new Vector3(),new Vector3(),new Vector3()];
    const temp = new Vector3();
    return (camera: Camera, gate: Gate, w:number, h:number, rect:Vector4) => {
        const width=span(gate), height=rise(gate);
        let left=w, right=0, bottom=h, top=0;
        const near = "near" in camera ? -Number(camera.near) : -.01;
        for (let i=0;i<4;i++) {
            const x = i===0 || i===3 ? -width/2 : width/2;
            worldPoint({x,y:i<2?0:height,z:0},gate,corners[i]).applyMatrix4(camera.matrixWorldInverse);
        }
        function include(v:Vector3) {
            temp.copy(v).applyMatrix4(camera.projectionMatrix);
            const x=(temp.x+1)*w/2, y=(temp.y+1)*h/2;
            left=Math.min(left,Math.floor(x)-2);
            bottom=Math.min(bottom,Math.floor(y)-2);
            right=Math.max(right,Math.ceil(x)+2);
            top=Math.max(top,Math.ceil(y)+2);
        }
        for (let i=0;i<4;i++) {
            const a=corners[i], b=corners[(i+1)%4];
            if (a.z<=near) include(a);
            if ((a.z<=near)!==(b.z<=near)) include(temp.lerpVectors(a,b,(near-a.z)/(b.z-a.z)));
        }
        left=Math.max(0,left);
        bottom=Math.max(0,bottom);
        right=Math.min(w,right);
        top=Math.min(h,top);
        rect.set(left,bottom,right-left,top-bottom);
        return right>left && top>bottom;
    };
}
