import { Matrix4, PerspectiveCamera } from "three";

// Centered 1.1 m beyond the gap between Tree_10 and Tree_14 in mountain.glb.
export const screen = { width: 3.84, x: 3.22, y: 1.46, z: 10.57, yaw: -2.28 };
export const terminal = { x: 0.91, y: 0.105, z: 8.04, yaw: -1.72 };
const sin = Math.sin(screen.yaw), cos = Math.cos(screen.yaw);

// Match the native player's object-fit: contain, including portrait video.
export function filmSize(width: number, height: number): [number, number] {
    const aspect = width > 0 && height > 0 ? width/height : 16/9;
    return [Math.min(9.6, 5.4*aspect), Math.min(5.4, 9.6/aspect)];
}

export function screenPoint(right: number, up: number, front: number): [number, number, number] {
    return [screen.x + right*cos + front*sin, screen.y + up, screen.z - right*sin + front*cos];
}

export function screenDepth(x: number, z: number) {
    return (x-screen.x)*sin + (z-screen.z)*cos;
}

export function frameScreen(camera: PerspectiveCamera, width: number, height: number, rect: DOMRect) {
    const scale = screen.width / Math.max(1, rect.width);
    const distance = height * scale / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.rotation.set(0, screen.yaw, 0);
    camera.position.set(...screenPoint((width/2 - rect.left - rect.width/2) * scale,
        (rect.top + rect.height/2 - height/2) * scale, distance));
}

// The eye and all four corners span the entire picture, including thin edge obstructions.
const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(y =>
    screenPoint(x * screen.width/2, y * screen.width * 9/32, 0)));

export function sightVolume(eye: {x: number; y: number; z: number}) {
    return new Float32Array([...corners, eye.x, eye.y, eye.z]);
}

// Leave the cross-origin player in one DOM node. CSS and WebGL use the same
// camera, including perspective foreshortening as the viewer turns or walks.
export function makeProjection() {
    const viewport = new Matrix4();
    const transform = new Matrix4();
    const plane = new Matrix4().makeRotationY(screen.yaw)
        .multiply(new Matrix4().makeScale(screen.width / 960, -screen.width / 960, 1));
    plane.setPosition(...screenPoint(-screen.width/2, screen.width * 9/32, 0));

    return (camera: PerspectiveCamera, width: number, height: number) => {
        camera.updateMatrixWorld();
        viewport.set(
            width/2, 0, 0, width/2,
            0, -height/2, 0, height/2,
            0, 0, 1, 0,
            0, 0, 0, 1,
        );
        transform.copy(viewport).multiply(camera.projectionMatrix)
            .multiply(camera.matrixWorldInverse).multiply(plane);
        const m = transform.elements;
        // The CSS layer is flat. Only X, Y and the homogeneous divisor matter.
        m[2] = m[6] = m[14] = m[8] = m[9] = m[11] = 0;
        m[10] = 1;
        return transform;
    };
}

const applied = new WeakMap<HTMLDivElement, string>();

// Keep the YouTube iframe visible without moving it between DOM parents.
// Never pause or seek just because a viewer turned away.
export function fitsScreen(m: number[], width: number, height: number) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const x of [0, 960]) for (const y of [0, 540]) {
        const w = m[3]*x + m[7]*y + m[15];
        if (w <= 0.01) return false;
        const u = (m[0]*x + m[4]*y + m[12])/w;
        const v = (m[1]*x + m[5]*y + m[13])/w;
        left = Math.min(left, u); right = Math.max(right, u);
        top = Math.min(top, v); bottom = Math.max(bottom, v);
    }
    const visibleWidth = Math.min(width, right) - Math.max(0, left);
    const visibleHeight = Math.min(height, bottom) - Math.max(0, top);
    return visibleWidth >= 200 && visibleHeight >= 200 &&
        visibleWidth * visibleHeight > 0.55 * (right-left) * (bottom-top);
}

export function placePlayer(element: HTMLDivElement, camera: PerspectiveCamera,
    size: { width: number; height: number }, target: DOMRect | undefined,
    walking: boolean, project: ReturnType<typeof makeProjection>, obstructed?: () => boolean) {
    let transform = "translateX(-120%)";
    const youtube = element.dataset.source === "youtube";
    if (target) {
        transform = `translate(${target.left}px,${target.top}px) scale(${target.width/960},${target.height/540})`;
    } else if (youtube && walking && screenDepth(camera.position.x, camera.position.z) > camera.near) {
        const m = project(camera, size.width, size.height).elements;
        if (fitsScreen(m, size.width, size.height) && !obstructed?.()) {
            transform = `matrix3d(${m.join(",")})`;
        }
    }
    if (youtube && transform === "translateX(-120%)") {
        const width = Math.max(200, Math.min(356, size.width - 24));
        transform = `translate(12px,12px) scale(${width / 960},${200 / 540})`;
    }
    // Browsers round serialized CSS matrices. Compare our own values instead.
    if (applied.get(element) !== transform) {
        element.style.transform = transform;
        applied.set(element, transform);
    }
}
