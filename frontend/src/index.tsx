import React from 'react';
import ReactDOM from 'react-dom/client';
import { KeyboardControls, useGLTF } from '@react-three/drei';
import './index.css';
import App from './App';

import { controlConfigs } from './data/control-configs';

useGLTF.setDecoderPath('/draco/');

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
root.render(
  <React.StrictMode>
    <KeyboardControls map={controlConfigs}>
      <App />
    </KeyboardControls>
  </React.StrictMode>
);
