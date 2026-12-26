import { Matrix4, PerspectiveCamera } from "three";

export const screen = { width: 3.84, x: -1.12, y: 1.46, z: 3.9 };
export const terminal = { x: 0.91, z: 7.7 };

// Leave the cross-origin player in one DOM node. CSS and WebGL use the same
// camera, including perspective foreshortening as the viewer turns or walks.
export function makeProjection() {
    const viewport = new Matrix4();
    const transform = new Matrix4();
    const plane = new Matrix4().makeScale(screen.width / 960, -screen.width / 960, 1);
    plane.setPosition(screen.x - screen.width/2, screen.y + screen.width * 9/32, screen.z);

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
    walking: boolean, project: ReturnType<typeof makeProjection>) {
    let transform = "translateX(-120%)";
    const youtube = element.dataset.source === "youtube";
    if (target) {
        transform = `translate(${target.left}px,${target.top}px) scale(${target.width/960},${target.height/540})`;
    } else if (walking && camera.position.z > screen.z + camera.near) {
        const m = project(camera, size.width, size.height).elements;
        if (youtube ? fitsScreen(m, size.width, size.height)
            : m[15] + Math.max(0, 960*m[3]) + Math.max(0, 540*m[7]) > camera.near) {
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
