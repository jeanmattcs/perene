import React from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import Registry from './features/registry/Registry';
import Succession from './features/succession/Succession';
createRoot(document.getElementById('root')!).render(new URLSearchParams(window.location.search).get("view")==="succession"?<Succession/>:<Registry/>);
