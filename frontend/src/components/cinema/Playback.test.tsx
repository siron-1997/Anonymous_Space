import { act, render } from "@testing-library/react";
import { Color, PerspectiveCamera, Vector3 } from "three";
import { videoId } from "@/types/cinema";
import { acoustics, CinemaEffects, Effects } from "./effects";
import { sampleHalves } from "./LocalFilm";
import PlayerView from "./Player";
import { frameScreen, makeProjection, placePlayer, screen, screenPoint, screenDepth } from "./projection";

test("only same-origin media paths are shared and query data stays local", () => {
    const path = "/media/Watch_01-test.webm";
    expect(videoId(path)).toBe(path);
    expect(videoId(location.origin + path + "?private=1#fragment")).toBe(path);
    expect(videoId("/media/film.mp4")).toBe("/media/film.mp4");
    for (const invalid of ["https://example.org" + path, "//outside" + path, "/media/film.html",
        "/media/sub/film.mp4", "/media/../film.mp4", "/media/" + "a".repeat(81) + ".mp4"]) {
        expect(videoId(invalid)).toBeNull();
    }
});

test("the two lights track the left and right halves and fade on dark frames", () => {
    const pixels = new Uint8ClampedArray(16 * 9 * 4);
    const colors: [Color, Color] = [new Color(), new Color()];
    for (let i = 0; i < 16*9; i++) pixels[i*4 + (i%16 < 8 ? 0 : 2)] = 255;
    sampleHalves(pixels, colors);
    expect(colors.map(c => c.getHex())).toEqual([0xff0000, 0x0000ff]);
    sampleHalves(pixels.fill(0), colors);
    expect(colors.map(c => c.getHex())).toEqual([0, 0]);
});

test("distance, obstacles and the rear of the screen reduce level and treble", () => {
    const near = acoustics(1, false, false);
    expect(near.volume).toBe(1);
    for (const sound of [acoustics(10,false,false), acoustics(1,true,false), acoustics(1,false,true)]) {
        expect(sound.volume).toBeLessThan(near.volume);
        expect(sound.cutoff).toBeLessThan(near.cutoff);
    }
    expect(acoustics(20, false, false).volume).toBe(0);
    const fx = new CinemaEffects();
    const pan = jest.fn();
    fx.local = pan;
    for (const yaw of [0, Math.PI]) fx.update(screen.x-1, screen.y, screen.z, yaw, false);
    expect(pan.mock.calls[0][0]).toBeCloseTo(1);
    expect(pan.mock.calls[1][0]).toBeCloseTo(-1);
    expect(pan.mock.calls[0][4]).toBeCloseTo(fx.master);
});

test("the rotated screen fits the theater viewport and attenuates sound behind it", () => {
    const camera = new PerspectiveCamera(45, 1280/720, 0.01, 400);
    const rect = new DOMRect(320, 82, 640, 360);
    frameScreen(camera, 1280, 720, rect);
    const matrix = makeProjection()(camera, 1280, 720);
    const corner = new Vector3(960, 540, 0).applyMatrix4(matrix);
    expect(corner.x).toBeCloseTo(rect.right);
    expect(corner.y).toBeCloseTo(rect.bottom);
    const fx = new CinemaEffects();
    const front = screenPoint(0, 0, 2);
    const back = screenPoint(0, 0, -2);
    expect(screenDepth(front[0], front[2])).toBeCloseTo(2);
    fx.update(...front, 0, false);
    const level = fx.attenuation;
    fx.update(...back, 0, false);
    expect(fx.attenuation).toBeCloseTo(level * 0.48);
});

test("turning away docks the same YouTube player and turning back never pauses or seeks", async () => {
    const originalObserver = window.IntersectionObserver;
    const originalYT = window.YT;
    const fx = new CinemaEffects();
    let intersection!: (ratio: number) => void;
    const api = { seekTo: jest.fn(), playVideo: jest.fn(), pauseVideo: jest.fn(),
        setVolume: jest.fn(), destroy: jest.fn() };
    const ready = jest.fn();
    window.IntersectionObserver = jest.fn(callback => {
        intersection = ratio => callback([{intersectionRatio: ratio}]);
        return { observe: jest.fn(), disconnect: jest.fn() };
    }) as unknown as typeof IntersectionObserver;
    window.YT = { Player: jest.fn((_frame, config) => {
        ready.mockImplementation(() => config.events.onReady({target: api}));
        return api;
    }) as unknown as NonNullable<Window["YT"]>["Player"] };
    jest.useFakeTimers();
    try {
        const state = { video: "abcde_1234-", position: 42, received: performance.now(),
            revision: "b".repeat(32), playing: true };
        const notify = jest.fn();
        const view = (sync: number) => <Effects.Provider value={fx}>
            <div data-source="youtube"><PlayerView state={state} sync={sync} notify={notify} /></div>
        </Effects.Provider>;
        const {container, rerender, unmount} = render(view(0));
        await act(async () => { await Promise.resolve(); ready(); intersection(0.2); });
        expect(api.playVideo).not.toHaveBeenCalled();
        const host = container.querySelector("div")!;
        const iframe = host.querySelector("iframe");
        expect(iframe).not.toBeNull();
        const camera = new PerspectiveCamera(45, 1280/720, 0.01, 400);
        camera.position.set(...screenPoint(0, 0, 6));
        const project = makeProjection();
        const turn = (yaw: number) => {
            camera.rotation.y = screen.yaw + yaw;
            placePlayer(host, camera, {width:1280, height:720}, undefined, true, project);
            return host.style.transform;
        };
        expect(turn(0)).toMatch(/^matrix3d/);
        act(() => intersection(1));
        expect(api.seekTo).toHaveBeenCalledWith(42, true);
        expect(turn(Math.PI)).toMatch(/^translate\(12px/);
        act(() => { intersection(0); fx.attenuation = 0.5; jest.advanceTimersByTime(3000); });
        expect(api.setVolume).toHaveBeenLastCalledWith(40);
        expect(turn(0)).toMatch(/^matrix3d/);
        act(() => intersection(1));
        expect(host.querySelector("iframe")).toBe(iframe);
        expect(api.seekTo).toHaveBeenCalledTimes(1);
        expect(api.playVideo).toHaveBeenCalledTimes(1);
        expect(api.pauseVideo).not.toHaveBeenCalled();
        rerender(view(1));
        expect(api.seekTo).toHaveBeenLastCalledWith(45, true);
        unmount();
        expect(api.destroy).toHaveBeenCalledTimes(1);
    } finally {
        window.IntersectionObserver = originalObserver;
        window.YT = originalYT;
        jest.useRealTimers();
    }
});
