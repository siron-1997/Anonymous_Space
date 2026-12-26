import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { applyUpdate, poseChanged, socketUrl, Visitor } from "@/types/websocket";
import { timeOfDay, localWeather, skies } from "@/utils/weather";

jest.mock("@/components/space", () => ({ Space: () => <div>3D</div> }));
jest.mock("@/components/etc", () => ({ Loading: () => null }));
jest.mock("@/components/common", () => ({
  Layout: ({ children }: React.PropsWithChildren) => <main>{children}</main>,
  SessionStatus: jest.requireActual("@/components/common/sessionStatus/SessionStatus").default,
  Interface: () => null,
  PointerLockCard: () => null,
}));

class Socket {
  static active: Socket;
  constructor() { Socket.active = this; }
  close = jest.fn();
  onmessage!: (event: {data: string}) => void;
  onclose!: () => void;
  receive(value: unknown) { this.onmessage({data: JSON.stringify(value)}); }
}
const me: Visitor = {
  id: "me", position: {x: 0, y: 0.3, z: 10}, quaternion: {x: 0, y: 0, z: 0, w: 1},
};
const snapshot = {type: "snapshot" as const, my_id: me.id, visitor_info: [me]};

test("wait, join, leave, disconnect and manually reconnect without stale members", () => {
  const original = window.WebSocket;
  Object.assign(window, {WebSocket: Socket});
  try {
    const view = render(<App />);
    const ws = Socket.active;
    expect(screen.getByRole("status")).toHaveTextContent("接続しています");
    act(() => ws.receive(snapshot));
    expect(screen.getByText("3D")).toBeVisible();
    act(() => ws.receive({type: "delta", changed: [{...me,id: "b"}, {...me,id: "c"}], left: []}));
    expect(screen.getByText("3")).toBeVisible();
    act(() => ws.receive({type: "delta", changed: [], left: ["b"]}));
    expect(screen.getByText("2")).toBeVisible();
    act(() => ws.onclose());
    fireEvent.click(screen.getByRole("button", {name: "再接続"}));
    expect(Socket.active).not.toBe(ws);
    act(() => Socket.active.receive(snapshot));
    expect(screen.getByText("1")).toBeVisible();
    view.unmount();
    expect(Socket.active.close).toHaveBeenCalled();
  } finally { window.WebSocket = original; }
});

test("a delta only replaces changed visitors", () => {
  const state = applyUpdate(snapshot, {type: "delta", changed: [{...me, id:"b"}], left: []});
  expect(state.visitor_info[0]).toBe(me);
  expect(socketUrl({protocol: "https:", host:"example.org"})).toBe("wss://example.org/ws");
  expect(socketUrl({protocol: "http:", host:"localhost:3000"})).toBe("ws://localhost:3000/ws");
});

test("send turns but suppress stationary poses and equivalent rotations", () => {
  expect(poseChanged(null, me)).toBe(true);
  expect(poseChanged(me, me)).toBe(false);
  expect(poseChanged(me, {...me, quaternion:{x:0,y:0,z:0,w:-1}})).toBe(false);
  expect(poseChanged(me, {...me, quaternion:{x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2}})).toBe(true);
});

test("daylight boundaries including 45 minutes across an hour", () => {
  const at = (h:number,m:number) => new Date(2025, 3, 1, h, m);
  const defaults = {sunrise:0,sunset:0};
  expect(timeOfDay(at(12,0), defaults)).toBe("lunch");
  expect(timeOfDay(at(15,0), defaults)).toBe("evening");
  expect(timeOfDay(at(18,45), defaults)).toBe("night");
  const sun = {sunrise: +at(6,40)/1000, sunset: +at(18,50)/1000};
  expect(timeOfDay(at(7,24),sun)).toBe("evening");
  expect(timeOfDay(at(7,25),sun)).toBe("lunch");
  expect(timeOfDay(at(19,34),sun)).toBe("evening");
  expect(timeOfDay(at(19,35),sun)).toBe("night");
});

test("offline skies use local daylight and disabled weather never requests a location", async () => {
  const original = globalThis.fetch;
  const request = jest.fn().mockResolvedValue({ok:true,json:async()=>({enabled:false,csrf:"token"})});
  const locate = jest.fn();
  globalThis.fetch = request;
  Object.defineProperty(navigator, "geolocation", {configurable:true, value:{getCurrentPosition:locate}});
  try {
    expect(skies["曇り"].clouds.all).toBeGreaterThan(skies["晴れ"].clouds.all);
    for (const sky of Object.values(skies)) {
      expect(timeOfDay(new Date(2025, 3, 1, 12), sky.sys)).toBe("lunch");
    }
    await expect(localWeather(new AbortController().signal)).rejects.toThrow();
    expect(locate).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    globalThis.fetch = original;
    Reflect.deleteProperty(navigator, "geolocation");
  }
});

test("weather requires opt-in and rounds before transmission, rejects incomplete results", async () => {
  const original = globalThis.fetch;
  const request = jest.fn().mockResolvedValueOnce({ok:true,json:async()=>({enabled:true,csrf:"token"})})
    .mockResolvedValueOnce({ok:true,json:async()=>({})});
  globalThis.fetch = request;
  Object.defineProperty(navigator,"geolocation",{configurable:true, value:{
    getCurrentPosition: (done: Function) => done({coords:{latitude:35.063,longitude:135.834}}),
  }});
  try {
    await expect(localWeather(new AbortController().signal)).rejects.toThrow();
    expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({lat:35.1,lon:135.8});
  } finally {
    globalThis.fetch = original;
    Reflect.deleteProperty(navigator, "geolocation");
  }
});
