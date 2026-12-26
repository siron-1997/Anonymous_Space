import { createRef, useState } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { makeProjection, screen as panel } from "./projection";
import { fireEvent, render, screen } from "@testing-library/react";
import { VisitorContext } from "@/App";
import { positionOf, videoId } from "@/types/cinema";
import { applyUpdate } from "@/types/websocket";
import Cinema from "./Cinema";

jest.mock("@/components/space", () => ({ Space: () => null }));
jest.mock("@/components/etc", () => ({ Loading: () => null }));
jest.mock("@/components/common", () => ({}));
jest.mock("./Player", () => () => <div>official player</div>);

const video = "abcde_1234-";
const clock = { video, playing: true, position: 30, revision: "b".repeat(32) };

test("only exact YouTube hosts and valid IDs survive pasted share links", () => {
    for (const url of [`https://youtu.be/${video}?si=private`, `https://m.youtube.com/shorts/${video}`,
        `https://www.youtube.com/watch?list=x&v=${video}&t=100`, `https://youtube.com/embed/${video}`]) {
        expect(videoId(url)).toBe(video);
    }
    for (const url of ["", "javascript:alert(1)", "https://youtube.com/watch?v=short",
        `https://youtube.com.example.org/watch?v=${video}`, `https://example.org@youtu.be/${video}`]) {
        expect(videoId(url)).toBeNull();
    }
});

test("first submission retains consent until the room acknowledges the load", () => {
    const send = jest.fn().mockReturnValue(true);
    const display = createRef<HTMLDivElement>(), surface = createRef<HTMLDivElement>();
    const view = (loaded: boolean) => <VisitorContext.Provider value={{sendJsonMessage:send,
        lastMessageData: {my_id:"a", visitor_info:[], cinema: loaded ? {...clock, received:0} : undefined}}}>
        <Cinema near watching walking={false} setIsLocked={jest.fn()} setWatching={jest.fn()}
            display={display} surface={surface} />
    </VisitorContext.Provider>;
    const {rerender} = render(view(false));
    fireEvent.change(screen.getByLabelText("YouTube URL"), {target:{value:`https://youtu.be/${video}`}});
    fireEvent.click(screen.getByText("上映する"));
    expect(screen.queryByText("official player")).toBeNull();
    rerender(view(true));
    expect(screen.getByText("official player")).toBeVisible();
    rerender(view(false));
    rerender(view(true));
    expect(screen.queryByText("official player")).toBeNull();
});

test("the same player stays mounted while walking and local exit leaves the room untouched", () => {
    const send = jest.fn();
    const data = {my_id:"a", visitor_info:[], cinema:{...clock, received:0}};
    const display = createRef<HTMLDivElement>(), surface = createRef<HTMLDivElement>();
    function Room() {
        const [watching, focus] = useState(true);
        const [walking, walk] = useState(false);
        return <VisitorContext.Provider value={{lastMessageData:data, sendJsonMessage:send}}>
            <Cinema near={false} walking={walking} watching={watching} setIsLocked={walk}
                setWatching={focus} display={display} surface={surface} />
            {walking && <span>walking</span>}
        </VisitorContext.Provider>;
    }
    render(<Room />);
    fireEvent.click(screen.getByText("視聴する"));
    const player = screen.getByText("official player");
    fireEvent.click(screen.getByText(/空間に戻る/));
    expect(screen.getByText("walking")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("official player")).toBe(player);
    fireEvent.keyDown(window, {code:"KeyE"});
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByText("official player")).toBe(player);
    fireEvent.click(screen.getByText("自分の視聴を終了"));
    expect(screen.queryByText("official player")).toBeNull();
    expect(send).not.toHaveBeenCalled();
});

test("projected player corners match the WebGL screen when viewed at an angle", () => {
    const project = makeProjection();
    const camera = new PerspectiveCamera(45, 1280/720, 0.01, 400);
    camera.position.set(2, 0.6, 10);
    camera.lookAt(panel.x, panel.y, panel.z);
    const matrix = project(camera, 1280, 720);
    for (const x of [0, 960]) for (const y of [0, 540]) {
        const css = new Vector3(x, y, 0).applyMatrix4(matrix);
        const scene = new Vector3(panel.x + (x-480)*panel.width/960,
            panel.y + (270-y)*panel.width/960, panel.z).project(camera);
        expect(css.x).toBeCloseTo((1+scene.x)*640, 5);
        expect(css.y).toBeCloseTo((1-scene.y)*360, 5);
    }
});

test("movement deltas preserve the playback anchor, pause and clear reset it", () => {
    const room = { my_id: "a", visitor_info: [] };
    const playing = applyUpdate(room, {type:"cinema", cinema:clock});
    const after = applyUpdate(playing, {type:"delta", changed:[], left:[]});
    expect(after.cinema).toBe(playing.cinema);
    expect(positionOf(after.cinema!, after.cinema!.received + 5000)).toBe(35);
    const paused = applyUpdate(after, {type:"cinema", cinema:{...clock, playing:false}});
    expect(positionOf(paused.cinema!, paused.cinema!.received + 5000)).toBe(30);
    expect(applyUpdate(paused, {type:"cinema", cinema:null}).cinema).toBeUndefined();
});

test("watching requires opt-in, and only a video ID goes to the room", () => {
    const send = jest.fn().mockReturnValue(true);
    const data = {my_id:"a", visitor_info:[], cinema:{...clock, received:0}};
    render(<VisitorContext.Provider value={{lastMessageData:data, sendJsonMessage:send}}>
        <Cinema near walking={false} watching setIsLocked={jest.fn()} setWatching={jest.fn()}
            display={createRef<HTMLDivElement>()} surface={createRef<HTMLDivElement>()} />
    </VisitorContext.Provider>);
    expect(screen.queryByText("official player")).toBeNull();
    fireEvent.click(screen.getByText("視聴する"));
    expect(screen.getByText("official player")).toBeVisible();
    fireEvent.click(screen.getByText("一時停止"));
    expect(send).toHaveBeenLastCalledWith({type:"cinema",action:"pause",revision:clock.revision});
    const input = screen.getByLabelText("YouTube URL");
    fireEvent.change(input, {target:{value:"https://invalid.example/"}});
    fireEvent.click(screen.getByText("動画を変更"));
    expect(send).toHaveBeenCalledTimes(1);
    fireEvent.change(input, {target:{value:"https://youtu.be/ZXCVBNMASDF?si=private"}});
    fireEvent.click(screen.getByText("動画を変更"));
    expect(send).toHaveBeenLastCalledWith({type:"cinema",action:"load",video:"ZXCVBNMASDF",revision:clock.revision});
});
