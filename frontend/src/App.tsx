import React from 'react';
import logo from './logo.svg';
import './App.css';

function App() {

  const socket = new WebSocket('ws://localhost:8000/ws/some_path/');

  socket.onopen = () => {
      console.log('WebSocket connected');
  };
  
  socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log('Received:', message.message);
  };
  
  socket.onclose = () => {
      console.log('WebSocket closed');
  };
  
  // メッセージを送信
  socket.send(JSON.stringify({ message: 'Hello, WebSocket!' }));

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
      </header>
    </div>
  );
}

export default App;
