import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Registry from './features/registry/Registry';
import Succession from './features/succession/Succession';
import Guide from './features/guide/Guide';
import EvidencePage from './features/guide/EvidencePage';
import { ActPage, VerificationPage } from './features/succession/ActPage';
import { useEffect } from 'react';

const view = new URLSearchParams(window.location.search).get('view');

createRoot(document.getElementById('root')!).render(
  view === 'verify' ? (
    <VerificationPage />
  ) : view === 'act' ? (
    <ActPage />
  ) : view === 'evidence' ? (
    <EvidencePage />
  ) : view === 'demo' || view === 'pitch' || !view ? (
    <Guide />
  ) : view === 'succession' ? (
    <Succession />
  ) : (
    <Registry />
  ),
);

// Wait for session to be ready - the Guide component will handle loading state
useEffect(() => {
  // Ensure root element exists
  const root = document.getElementById('root');
  if (!root) {
    const waitForRoot = setInterval(() => {
      const r = document.getElementById('root');
      if (r) {
        clearInterval(waitForRoot);
        // Trigger re-render after root is available
        window.dispatchEvent(new Event('resize'));
      }
    }, 100);
    return () => clearInterval(waitForRoot);
  }
}, []);