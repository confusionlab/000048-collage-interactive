import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Home from './page';
import Room from './room';
import './globals.css';
createRoot(document.getElementById('root')!).render(<StrictMode>{window.location.pathname === '/room' ? <Room /> : <Home />}</StrictMode>);
