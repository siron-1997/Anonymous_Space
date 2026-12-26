import { Camera, PerspectiveCamera, Plane, Vector3, Vector4 } from "three";
import type { Position } from "@/types/websocket";

export const cityX = 140;
export const lakeGate = { x: -0.22, z: 10.58, yaw: -2.606 };
export const cityGate = { x: cityX, z: 6, yaw: Math.PI };
export type Gate = typeof lakeGate;
export const width = 1.08, height = 1.62;
export const inCity = (p: Position) => p.x > cityX / 2;
export const exitOf = (gate: Gate) => gate === lakeGate ? cityGate : lakeGate;
export const gateOf = (p: Position) => inCity(p) ? cityGate : lakeGate;
export const turnThrough = (gate: Gate) => exitOf(gate).yaw + Math.PI - gate.yaw;

export function relative(p: Position, gate: Gate) {
    const dx = p.x - gate.x, dz = p.z - gate.z;
    const c = Math.cos(gate.yaw), s = Math.sin(gate.yaw);
    return { x: dx*c - dz*s, y: p.y, z: dx*s + dz*c };
}

export function worldPoint(p: Position, gate: Gate, out = new Vector3()) {
    const c = Math.cos(gate.yaw), s = Math.sin(gate.yaw);
    return out.set(gate.x + p.x*c + p.z*s, p.y, gate.z - p.x*s + p.z*c);
}

export function through(p: Position, gate: Gate, out = new Vector3()) {
    const local = relative(p, gate);
    return worldPoint({ x: -local.x, y: local.y, z: -local.z }, exitOf(gate), out);
}

// Interpolate the crossing at the plane, even if the avatar moves diagonally.
export function crossed(before: Position, after: Position, gate: Gate) {
    const a = relative(before, gate), b = relative(after, gate);
    if (a.z === b.z || (a.z > 0) === (b.z > 0)) return false;
    const t = a.z / (a.z - b.z);
    const x = a.x + t*(b.x-a.x), y = a.y + t*(b.y-a.y);
    return Math.abs(x) <= width/2 - 0.125 && y >= -0.02 && y < height - 0.36;
}

// Match the viewer's projection pixel for pixel, even when a tiny part of the
// opening fills the screen. Cut away everything on the eye side of the exit.
export function frameGate(camera: PerspectiveCamera, viewer: Camera, gate: Gate, clip: Plane) {
    const exit = exitOf(gate);
    const side = relative(viewer.position,gate).z >= 0 ? 1 : -1;
    through(viewer.position,gate,camera.position);
    camera.quaternion.copy(viewer.quaternion);
    camera.rotateOnWorldAxis(up,turnThrough(gate));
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
