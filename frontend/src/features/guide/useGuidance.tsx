import { useState } from 'react';

const KEY = 'perene.guidance';
export function setGuidance(enabled: boolean) {
  try {
    sessionStorage.setItem(KEY, enabled ? 'on' : 'off');
  } catch {
    /* preference only */
  }
}
export function useGuidance() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === 'on';
    } catch {
      return false;
    }
  });
  return [
    enabled,
    (value: boolean) => {
      setGuidance(value);
      setEnabled(value);
    },
  ] as const;
}

export function GuideToggle({
  enabled,
  change,
}: {
  enabled: boolean;
  change: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="process-link guide-toggle"
      aria-pressed={enabled}
      onClick={() => change(!enabled)}
    >
      {enabled ? 'Desativar orientação' : 'Ativar orientação'}
    </button>
  );
}
