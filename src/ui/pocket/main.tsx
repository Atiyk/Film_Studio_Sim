import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import '@fontsource/gloock';
import '../styles.css';
import './pocket.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Pocket } from './Pocket';

createRoot(document.getElementById('root')!).render(<StrictMode><Pocket /></StrictMode>);
