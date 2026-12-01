import { useState } from 'react';
import { Icon } from '../../components/icons';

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
      <Icon name="bulb" size={18} />
      <span className="guide-toggle-text">
        {enabled ? 'Desativar orientação' : 'Ativar orientação'}
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
