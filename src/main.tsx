import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import './base.css';
import GluringPage from './gluring/GluringPage';

createRoot(document.getElementById('root')!).render(<StrictMode><GluringPage/></StrictMode>);
