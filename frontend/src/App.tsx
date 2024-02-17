import React, { useEffect, useCallback, useState, Suspense } from 'react';
import useWebSocket, { ReadyState } from 'react-use-websocket';
import { Loading } from "@/components/etc";
import { Space } from "@/components/space";
import { PointerLockCard, Interface, Layout, SessionStatus } from "@/components/common";
import { initialLastMessageData } from "@/data/initial-last-message";
import "bootstrap/dist/css/bootstrap.min.css";
import './App.css';

type My_Id = string;
type Visitor = {
  channel_name: string;
  id: string;
  position: { x: number, y: number, z: number };
  rotation: { x: number, y: number, z: number };
}
type VisitorInfo = Visitor[];
type LastMessageData = {
  my_id: My_Id;
  visitor_info: VisitorInfo;
}
type SendJsonMessage = any;
type Context = {
  lastMessageData: LastMessageData;
  sendJsonMessage: SendJsonMessage;
}

export const VisitorContext = React.createContext<Context>({
  lastMessageData: initialLastMessageData,
  sendJsonMessage: null
});

const App: React.FC = () => {
  const [isLocked, setIsLocked] = useState<boolean>(false);
  // webSocketパス
  const socketUrl: string = 'ws://localhost:8000/ws';

  const {
    sendMessage,
    sendJsonMessage,
    lastMessage,
    readyState
  } = useWebSocket(socketUrl);

  const connectionStatus = {
    [ReadyState.CONNECTING]: 'Connecting',
    [ReadyState.OPEN]: 'Open',
    [ReadyState.CLOSING]: 'Closing',
    [ReadyState.CLOSED]: 'Closed',
    [ReadyState.UNINSTANTIATED]: 'Uninstantiated',
  }

  // useEffect(() => {
  //   if (process.env.NODE_ENV === "development") {
  //     console.log(`接続ステータス: ${connectionStatus[readyState]}`);
  //   }
  // }, [connectionStatus[readyState]]);

  // useEffect(() => {
  //   if (process.env.NODE_ENV === "development") {
  //     if (lastMessage !== null) {
  //       const data: any = JSON.parse(lastMessage?.data);
  //       console.log("訪問者数: " + data?.visitor_info?.length);
  //       console.log("訪問者の情報:", data?.visitor_info);
  //     }
  //   }
  // }, [lastMessage]);

  return (
    <div className="App">
      <Suspense fallback={<Loading />}>
        <Layout isLocked={isLocked}>
          {lastMessage && (
            <VisitorContext.Provider
              value={{ lastMessageData: JSON.parse(lastMessage?.data), sendJsonMessage }}
            >
              <Space setIsLocked={setIsLocked} />
              <Interface isLocked={isLocked} />
              <SessionStatus isLocked={isLocked} />
              <PointerLockCard isLocked={isLocked} />
            </VisitorContext.Provider>
          )}
        </Layout>
      </Suspense>
    </div>
  );
}

export default App;
