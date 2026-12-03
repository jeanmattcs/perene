import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Registry from './features/registry/Registry';
import Succession from './features/succession/Succession';
import Guide from './features/guide/Guide';
import HomePage from './features/home/HomePage';
import EvidencePage from './features/guide/EvidencePage';
import { ActPage, VerificationPage } from './features/succession/ActPage';
const view = new URLSearchParams(window.location.search).get('view');
createRoot(document.getElementById('root')!).render(
  view === 'verify' ? (
    <VerificationPage />
  ) : view === 'act' ? (
    <ActPage />
  ) : view === 'evidence' ? (
    <EvidencePage />
  ) : !view || view === 'proposal' || view === 'explore' ? (
    <HomePage explore={view === 'explore'} />
  ) : view === 'demo' || view === 'pitch' ? (
    <Guide />
  ) : view === 'succession' ? (
    <Succession />
  ) : (
    <Registry />
  ),
);
