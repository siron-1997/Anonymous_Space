import React, { useState, useEffect, useCallback, Suspense } from 'react';
import useWebSocket, { ReadyState } from 'react-use-websocket';
import { Loading } from "./components/etc";
import { Space } from "./components/space";
import { initialLastMessage } from "./data/initial-last-message";
import './App.css';

type My_Id = string;
type Visitor = {
  channel_name: string;
  id: string;
  position: { x: number, y: number, z: number };
  rotation: { x: number, y: number, z: number };
}
type VisitorInfo = Visitor[];
type LastMessage = {
  data: {
    my_id: My_Id;
    visitor_info: VisitorInfo;
  };
}
type SendJsonMessage = any;
type Context = {
  lastMessage: LastMessage;
  sendJsonMessage: SendJsonMessage;
}

export const VisitorContext = React.createContext<Context>({
  lastMessage: initialLastMessage,
  sendJsonMessage: null
});

const App: React.FC = () => {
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

  if (process.env.NODE_ENV === "development") {
    console.log(`接続ステータス: ${connectionStatus[readyState]}`);
    if (lastMessage !== null) {
      const data: any = JSON.parse(lastMessage?.data);
      console.log("訪問者数: " + data?.visitor_Info.length);
      console.log("訪問者の情報:", data?.visitor_info);
    }
  }

  return (
    <div className="App">
      <Suspense fallback={<Loading />}>
        <VisitorContext.Provider
          value={{ lastMessage: JSON.parse(lastMessage?.data), sendJsonMessage }}
        >
          <Space />
        </VisitorContext.Provider>
      </Suspense>
    </div>
  );
}

export default App;
