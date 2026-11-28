import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Registry from './features/registry/Registry';
import Succession from './features/succession/Succession';
import Guide from './features/guide/Guide';
import EvidencePage from './features/guide/EvidencePage';
import PitchPage from './features/guide/PitchPage';
import { ActPage, VerificationPage } from './features/succession/ActPage';
const view = new URLSearchParams(window.location.search).get('view');
createRoot(document.getElementById('root')!).render(
  view === 'pitch' ? (
    <PitchPage />
  ) : view === 'verify' ? (
    <VerificationPage />
  ) : view === 'act' ? (
    <ActPage />
  ) : view === 'evidence' ? (
    <EvidencePage />
  ) : view === 'demo' || !view ? (
    <Guide />
  ) : view === 'succession' ? (
    <Succession />
  ) : (
    <Registry />
  ),
);
