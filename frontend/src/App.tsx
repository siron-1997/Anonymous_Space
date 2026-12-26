import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Loading } from "@/components/etc";
import { Space } from "@/components/space";
import { PointerLockCard, Interface, Layout, SessionStatus } from "@/components/common";
import { applyUpdate, LastMessage, SendJsonMessage, socketUrl } from "@/types/websocket";
import "bootstrap/dist/css/bootstrap.min.css";
import "./App.css";

type Context = { lastMessageData: LastMessage; sendJsonMessage: SendJsonMessage };
export const VisitorContext = React.createContext<Context>({
  lastMessageData: { my_id: "", visitor_info: [] }, sendJsonMessage: () => false,
});

export default function App() {
  const [isLocked, setIsLocked] = useState(false);
  const [watching, setWatching] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [room, setRoom] = useState<LastMessage | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const sendJsonMessage = useCallback<SendJsonMessage>(pose => {
    const ws = socket.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > 4096) return false;
    ws.send(JSON.stringify(pose));
    return true;
  }, []);

  useEffect(() => {
    const ws = new WebSocket(socketUrl(window.location));
    socket.current = ws;
    let latest: LastMessage | null = null;
    const timeout = window.setTimeout(fail, 10000);
    function fail() {
      if (socket.current !== ws) return;
      clearTimeout(timeout);
      socket.current = null;
      ws.close();
      setRoom(null);
      setIsLocked(false);
      setWatching(false);
      setFailed(true);
    }
    ws.onmessage = event => {
      if (socket.current !== ws) return;
      try {
        latest = applyUpdate(latest, JSON.parse(event.data));
        clearTimeout(timeout);
        setRoom(latest);
      } catch { fail(); }
    };
    ws.onerror = ws.onclose = fail;
    return () => {
      clearTimeout(timeout);
      socket.current = null;
      ws.close();
    };
  }, [attempt]);

  return (
    <div className="App">
      <Suspense fallback={<Loading />}>
        <Layout isLocked={isLocked || watching}>
          {room ? (
            <VisitorContext.Provider value={{ lastMessageData: room, sendJsonMessage }}>
              <Space isLocked={isLocked} setIsLocked={setIsLocked} watching={watching} setWatching={setWatching} />
              <Interface isLocked={isLocked} />
              {!watching && <SessionStatus isLocked={isLocked} />}
              <PointerLockCard isLocked={isLocked || watching} />
            </VisitorContext.Provider>
          ) : (
            <div className="vh-100 d-flex flex-column justify-content-center align-items-center bg-dark text-white">
              <p role="status">{failed ? "空間に接続できませんでした。" : "空間に接続しています…"}</p>
              {failed && <button className="btn btn-light" onClick={() => {
                setFailed(false);
                setAttempt(n => n + 1);
              }}>再接続</button>}
            </div>
          )}
        </Layout>
      </Suspense>
    </div>
  );
}
