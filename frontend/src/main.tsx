import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Registry from './features/registry/Registry';
import Succession from './features/succession/Succession';
import Guide from './features/guide/Guide';
import PitchPage from './features/guide/PitchPage';
import ExperiencePage from './features/experiences/ExperiencePage';
import HomePage from './features/home/HomePage';
import { ActPage, VerificationPage } from './features/succession/ActPage';
const view = new URLSearchParams(window.location.search).get('view');
createRoot(document.getElementById('root')!).render(
  view === 'verify' ? (
    <VerificationPage />
  ) : view === 'act' ? (
    <ActPage />
  ) : !view || view === 'proposal' || view === 'explore' ? (
    <HomePage explore={view === 'explore'} />
  ) : view === 'experiences' ? (
    <ExperiencePage />
  ) : view === 'pitch' ? (
    <PitchPage />
  ) : view === 'demo' ? (
    <Guide />
  ) : view === 'succession' ? (
    <Succession />
  ) : view === 'registry' ? (
    <Registry />
  ) : (
    <HomePage />
  ),
);
