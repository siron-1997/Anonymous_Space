import { createRef } from "react";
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
            display={createRef<HTMLDivElement>()} />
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
