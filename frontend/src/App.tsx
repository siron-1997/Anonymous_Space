import React, { useEffect } from 'react';
import useWebSocket from 'react-use-websocket';
import logo from './logo.svg';
import './App.css';

const socketUrl: string = 'ws://localhost:8000/ws/some_path/';

function App() {
  const {
    sendMessage,
    lastMessage,
    readyState,
  } = useWebSocket(socketUrl, {
    shouldReconnect: (closeEvent) => true, // 自動的に再接続
  });

  // メッセージを送信するイベントハンドラ
  const handleClick = () => {
    sendMessage(JSON.stringify({ message: 'Your message' }));
  };

  // 受信したメッセージを処理
  useEffect(() => {
    if(lastMessage !== null) {
      const data = JSON.parse(lastMessage.data);
      console.log('Received a message', data.message);
    }
  }, [lastMessage]);

  // WebSocketの接続状態を確認
  console.log('WebSocket connection state', readyState);

  return (
    <div className="App">
      <header className="App-header">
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
        <h1>Hello Junpei!</h1>
      </header>
    </div>
  );
}

export default App;
