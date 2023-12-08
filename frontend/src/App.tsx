import React, { useState, useEffect, useCallback } from 'react';
import useWebSocket, { ReadyState } from 'react-use-websocket';
import { Space } from "./components/space";
import logo from './logo.svg';
import './App.css';

function App() {
  const socketUrl: string = 'ws://localhost:8000/ws';
  const [messageHistory, setMessageHistory] = useState<Array<any>>([]);
  const [visitorCount, setVisitorCount] = useState<number>(0);
  const [visitorId, setVisitorId] = useState<string>("");

  const {
    sendMessage,
    sendJsonMessage,
    lastMessage,
    readyState
  } = useWebSocket(socketUrl);

  const handleClickSendMessage = useCallback(() => {
    sendMessage('Hello')
  }, []);
  const handleClickSendJsonMessage = useCallback(() => {
    sendJsonMessage({ msg: 'Hello' })
  }, [])

  const connectionStatus = {
    [ReadyState.CONNECTING]: 'Connecting',
    [ReadyState.OPEN]: 'Open',
    [ReadyState.CLOSING]: 'Closing',
    [ReadyState.CLOSED]: 'Closed',
    [ReadyState.UNINSTANTIATED]: 'Uninstantiated',
  }

  useEffect(() => {
    if (lastMessage !== null) {
      setMessageHistory(prev => prev.concat(lastMessage));
      const data: any = JSON.parse(lastMessage.data);
      // WebSocket から受け取った訪問者数を取得
      if (data.visitor_count !== undefined) {
        setVisitorCount(data.visitor_count);
        if (data.visitor_id !== undefined) {
          setVisitorId(data.visitor_id);
        }
      }
    }
  }, [lastMessage])

  return (
    <div className="App">
      <Space />
      {/* <header className="App-header">
        <img src={logo} className="App-logo" alt="logo" />
        <p>
          Edit <code>src/App.tsx</code> and save to reload.
        </p>
        <a
          className="App-link"
          href="https://reactjs.org"
          target="_blank"
          rel="noopener noreferrer"
        >
          Learn React
        </a>
      </header>
      
      <div>
        <p>ID: {visitorId}</p>
        <p>ユーザー: {visitorCount}人</p>
        <button
          onClick={handleClickSendMessage}
          disabled={readyState !== ReadyState.OPEN}
        >
          Click Me to send 'Hello'
          </button>
          <button
          onClick={handleClickSendJsonMessage}
          disabled={readyState !== ReadyState.OPEN}
        >
          Click Me to send JSON 'Hello'
        </button>
        <span>The WebSocket is currently {connectionStatus[readyState]}</span>
        {lastMessage ? <span>Last Message: {lastMessage.data}</span> : null}
        <ul>
          {messageHistory.map((message, i) => (
            <React.Fragment key={i}>
              <div>{message ? message.data : null}</div>
            </React.Fragment>
          ))}
        </ul>
      </div> */}
    </div>
  );
}

export default App;
