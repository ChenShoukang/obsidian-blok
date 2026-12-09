import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { createBrowserStorageAdapter } from './storage/vaultAdapter';
import './styles/web-host.css';
import './styles/mono-os.css';

const adapter = createBrowserStorageAdapter();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App adapter={adapter} />
  </React.StrictMode>
);
