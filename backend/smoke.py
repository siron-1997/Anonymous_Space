"""Run against an isolated local Compose stack on the indicated loopback port."""
import asyncio
import base64
import json
import sys
from contextlib import AsyncExitStack

import requests
from websockets.asyncio.client import connect


async def main(port, scheme):
    host = f"localhost:{port}"
    base = f"http://127.0.0.1:{port}"
    origin = f"{scheme}://{host}"
    paths = ("/", "/get-weather", "/models/gltf/ghost_other.glb", "/welcome.svg",
             "/draco/draco_decoder.wasm", "/draco/draco_wasm_wrapper.js")
    auth = {}
    if "--private" in sys.argv:
        password = sys.stdin.readline().strip()
        assert password, "Supply the test invitation on stdin"
        for path in (*paths, "/ws"):
            assert requests.get(base + path, timeout=8).status_code == 401
        encoded = base64.b64encode(f"guest:{password}".encode()).decode()
        auth["Authorization"] = f"Basic {encoded}"
        print("PASS: private site, API, assets and WebSocket require authentication")
    headers = {"Host": host, **auth}
    for path in paths:
        response = requests.get(base + path, headers=headers, timeout=8)
        response.raise_for_status()
        if path.endswith(".glb"):
            assert response.content[:4] == b"glTF"
        if path == "/get-weather":
            assert response.json()["csrf"] and response.json()["enabled"] is False
        if path.endswith(".wasm"):
            assert response.content[:4] == b"\0asm"
        if path.endswith(".js"):
            assert b"DracoDecoderModule" in response.content
        if path.endswith(".svg"):
            assert b"<svg" in response.content

    async with AsyncExitStack() as stack:
        clients, states, ids = [], [], []
        # Exercise a snapshot larger than the client pose size limit.
        for _ in range(5):
            ws = await stack.enter_async_context(connect(
                f"ws://localhost:{port}/ws", origin=origin, additional_headers=auth, proxy=None,
                open_timeout=6, close_timeout=2))
            clients.append(ws)
            data = json.loads(await asyncio.wait_for(ws.recv(), 5))
            ids.append(data["my_id"])
            states.append({v["id"]: v for v in data["visitor_info"]})

        async def wait_for(index, done):
            state = states[index]
            async with asyncio.timeout(6):
                while not done(state):
                    update = json.loads(await clients[index].recv())
                    assert update["type"] == "delta"
                    for uid in update["left"]:
                        state.pop(uid, None)
                    for visitor in update["changed"]:
                        state[visitor["id"]] = visitor

        for i in range(len(clients)):
            await wait_for(i, lambda s: set(ids) == set(s))
        pose = {"position": {"x": 1, "y": 0.3, "z": 10},
                "quaternion": {"x": 0, "y": 0, "z": 0, "w": 1}}
        await clients[1].send(json.dumps(pose))
        for i in (0, 2, 3, 4):
            await wait_for(i, lambda s: s[ids[1]]["position"]["x"] == 1)
        pose["quaternion"] = {"x": 0, "y": 0.707107, "z": 0, "w": 0.707107}
        await clients[1].send(json.dumps(pose))
        for i in (0, 2, 3, 4):
            await wait_for(i, lambda s: s[ids[1]]["quaternion"]["y"] > 0.7)
        await clients[0].close()
        for i in (1, 2, 3, 4):
            await wait_for(i, lambda s: set(s) == set(ids[1:]))
        print("PASS: HTTP, model, CSRF, five joins, movement, rotation and leave")


if __name__ == "__main__":
    asyncio.run(main(int(sys.argv[1]), sys.argv[2]))
