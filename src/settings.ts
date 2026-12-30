import { useState } from 'react';
import { LETTERS } from './letters.ts';

const LEARNED_KEY = 'aerophonetic_learned_v3';

const SETTINGS = {
  random: { key: 'aerophonetic_setting_random_order', initial: false },
  endless: { key: 'aerophonetic_setting_endless', initial: false },
  skipLearned: { key: 'aerophonetic_setting_skip_learned', initial: true },
  showAnswer: { key: 'aerophonetic_setting_show_answer', initial: true },
  swipeUp: { key: 'aerophonetic_setting_swipe_up_index', initial: true },
  hideLearned: { key: 'aerophonetic_index_hide_learned', initial: false },
  hideWords: { key: 'aerophonetic_index_hide_words', initial: false },
};

type Name = keyof typeof SETTINGS;
export type Settings = Record<Name, boolean>;

const NAMES = Object.keys(SETTINGS) as Name[];
const DEFAULTS = Object.fromEntries(NAMES.map((name) => [name, SETTINGS[name].initial])) as Settings;

// localStorage throws when it's blocked or full. The app then still works, it just forgets.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // not saved
  }
}

function readSettings(): Settings {
  const settings = { ...DEFAULTS };
  for (const name of NAMES) {
    const stored = read(SETTINGS[name].key);
    if (stored !== null) settings[name] = stored === 'true';
  }
  return settings;
}

function readLearned(): string[] {
  try {
    const stored = JSON.parse(read(LEARNED_KEY) ?? '[]');
    return Array.isArray(stored) ? LETTERS.filter((letter) => stored.includes(letter)) : [];
  } catch {
    return [];
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(readSettings);
  const [learned, setLearned] = useState(readLearned);

  const change = (name: Name, value: boolean) => {
    setSettings((current) => ({ ...current, [name]: value }));
    write(SETTINGS[name].key, String(value));
  };

  const saveLearned = (letters: string[]) => {
    setLearned(letters);
    write(LEARNED_KEY, letters.length ? JSON.stringify(letters) : null);
  };

  const clear = () => {
    saveLearned([]);
    setSettings(DEFAULTS);
    for (const name of NAMES) write(SETTINGS[name].key, null);
  };

  return { settings, change, learned, saveLearned, clear };
}
