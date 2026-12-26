import { createRef, useState } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { makeProjection, screenPoint, screen as panel } from "./projection";
import { fireEvent, render, screen } from "@testing-library/react";
import { VisitorContext } from "@/App";
import { positionOf, videoId } from "@/types/cinema";
import { applyUpdate } from "@/types/websocket";
import Cinema from "./Cinema";
import { FilmContext } from "./effects";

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
    fireEvent.change(screen.getByLabelText(/YouTube URL/), {target:{value:`https://youtu.be/${video}`}});
    fireEvent.click(screen.getByText("上映する"));
    expect(screen.queryByText("official player")).toBeNull();
    rerender(view(true));
    expect(screen.getByText("official player")).toBeVisible();
    rerender(view(false));
    rerender(view(true));
    expect(screen.queryByText("official player")).toBeNull();
});

test.each([false,true])("only shows the button by the console when walking=%s",walking=>{
    const view = (near:boolean) => <Cinema near={near} walking={walking} watching={false}
        setWatching={jest.fn()} setIsLocked={jest.fn()} display={createRef()} surface={createRef()} />;
    const {rerender} = render(view(false));
    expect(screen.queryByText(/シアターを開く/)).toBeNull();
    rerender(view(true));
    expect(screen.getByText(/シアターを開く/)).toBeVisible();
    rerender(view(false));
    expect(screen.queryByText(/シアターを開く/)).toBeNull();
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
    expect(screen.queryByText(/シアター操作/)).toBeNull();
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
    camera.position.set(...screenPoint(2, -0.86, 6));
    camera.lookAt(panel.x, panel.y, panel.z);
    const matrix = project(camera, 1280, 720);
    for (const x of [0, 960]) for (const y of [0, 540]) {
        const css = new Vector3(x, y, 0).applyMatrix4(matrix);
        const scene = new Vector3(...screenPoint((x-480)*panel.width/960,
            (270-y)*panel.width/960, 0)).project(camera);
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
    const input = screen.getByLabelText(/YouTube URL/);
    fireEvent.change(input, {target:{value:"https://invalid.example/"}});
    fireEvent.click(screen.getByText("動画を変更"));
    expect(send).toHaveBeenCalledTimes(1);
    fireEvent.change(input, {target:{value:"https://youtu.be/ZXCVBNMASDF?si=private"}});
    fireEvent.click(screen.getByText("動画を変更"));
    expect(send).toHaveBeenLastCalledWith({type:"cinema",action:"load",video:"ZXCVBNMASDF",revision:clock.revision});
});

test("a pasted Windows path points to the private picker and never reaches the room", () => {
    const send = jest.fn();
    render(<VisitorContext.Provider value={{lastMessageData:{my_id:"a", visitor_info:[]}, sendJsonMessage:send}}>
        <Cinema near walking={false} watching setIsLocked={jest.fn()} setWatching={jest.fn()}
            display={createRef<HTMLDivElement>()} surface={createRef<HTMLDivElement>()} />
    </VisitorContext.Provider>);
    fireEvent.change(screen.getByLabelText(/YouTube URL/), {target:{value:"C:\\Videos\\My Clip.mp4"}});
    fireEvent.click(screen.getByText("上映する"));
    expect(screen.getByRole("status")).toHaveTextContent("PCの動画を選ぶ");
    expect(send).not.toHaveBeenCalled();
});

test("a personal file survives room changes and walking, and its URLs are released on replacement and exit", () => {
    const send = jest.fn();
    const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = jest.fn().mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLCanvasElement.prototype,"getContext").mockReturnValue(null);
    jest.spyOn(HTMLMediaElement.prototype,"pause").mockImplementation(() => {});
    jest.spyOn(HTMLMediaElement.prototype,"load").mockImplementation(() => {});
    const play = jest.spyOn(HTMLMediaElement.prototype,"play").mockResolvedValue(undefined);
    const display = createRef<HTMLDivElement>(), surface = createRef<HTMLDivElement>();
    const output = jest.fn();
    const view = (watching: boolean, playing: boolean) => (
        <VisitorContext.Provider value={{lastMessageData:{my_id:"a", visitor_info:[],
            cinema:{...clock, received:0, playing}}, sendJsonMessage:send}}>
            <FilmContext.Provider value={[null, output]}>
                <Cinema near walking={!watching} watching={watching} setIsLocked={jest.fn()} setWatching={jest.fn()}
                    display={display} surface={surface} />
            </FilmContext.Provider>
        </VisitorContext.Provider>
    );
    try {
        const {container, rerender} = render(view(true,true));
        const clip = new File(["video"], "録画 2026.12.26.mp4", {type:"video/mp4"});
        const picker = screen.getByLabelText("PCの動画ファイル");
        fireEvent.change(picker, {target:{files:[new File(["bad"], "wrong.txt")]}});
        expect(URL.createObjectURL).not.toHaveBeenCalled();
        fireEvent.change(picker, {target:{files:[clip]}});
        expect(URL.createObjectURL).toHaveBeenCalledWith(clip);
        expect(screen.queryByText("全員の操作")).toBeNull();
        const video = container.querySelector("video")!;
        expect(video).toHaveAttribute("src", "blob:first");
        fireEvent.loadedMetadata(video);
        fireEvent.loadedData(video);
        rerender(view(false,false));
        expect(output).toHaveBeenLastCalledWith(video);
        expect(video.closest(".lake-viewport")).toHaveAttribute("inert");
        rerender(view(true,true));
        expect(container.querySelector("video")).toBe(video);
        expect(play).toHaveBeenCalledTimes(1);
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
        const next = new File(["clip"], "new.webm");
        fireEvent.drop(screen.getByRole("dialog"), {dataTransfer:{files:[next]}});
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:first");
        expect(output).toHaveBeenLastCalledWith(null);
        expect(container.querySelector("video")).toHaveAttribute("src", "blob:second");
        fireEvent.click(screen.getByText("再生を終了"));
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:second");
        expect(container.querySelector("video")).toBeNull();
        expect(screen.getByText("視聴する")).toBeVisible();
        expect(send).not.toHaveBeenCalled();
    } finally {
        jest.restoreAllMocks();
        URL.createObjectURL = create;
        URL.revokeObjectURL = revoke;
    }
});
