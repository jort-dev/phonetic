import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import banner from './assets/banner.png';
import { LETTERS, wordFor } from './letters.ts';
import { eligible, learnedChanged, next, start } from './session.ts';
import { useSettings, type Settings } from './settings.ts';
import { Sheet, Switch, Tick } from './Sheet.tsx';

const ANSWER_TIME = 500; // ms

export default function App() {
  const { settings, change, learned, saveLearned, clear } = useSettings();
  const [open, setOpen] = useState<'index' | 'settings' | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const optionsFor = (changes: Partial<Settings> & { learned?: string[] } = {}) => ({ ...settings, learned, ...changes });
  const [session, setSession] = useState(() => start(optionsFor()));
  const letter = session.deck[session.index];
  const allLearned = eligible(optionsFor()).length === 0;

  const setLearned = (letters: string[]) => {
    saveLearned(letters);
    setSession((current) => learnedChanged(current, optionsFor({ learned: letters })));
  };
  const toggleLearned = (char: string) =>
    setLearned(learned.includes(char) ? learned.filter((other) => other !== char) : [...learned, char]);

  const changeSetting = (name: keyof Settings, value: boolean) => {
    change(name, value);
    if (name === 'random' || name === 'skipLearned') setSession(start(optionsFor({ [name]: value })));
  };

  const restart = () => setSession(start(optionsFor()));
  const advance = () => setSession((current) => next(current, optionsFor()));

  const tap = () => {
    if (allLearned) return;
    if (session.done) restart();
    else if (settings.showAnswer && !session.answer) setSession({ ...session, answer: true });
    else advance();
  };

  // The latest version of these functions, for the timer and the keyboard
  const latest = useRef({ tap, advance });
  useEffect(() => {
    latest.current = { tap, advance };
  });

  useEffect(() => {
    if (!session.answer) return;
    const timer = setTimeout(() => latest.current.advance(), ANSWER_TIME);
    return () => clearTimeout(timer);
  }, [session.answer]);

  useEffect(() => {
    if (open) return;
    const onKey = (e: KeyboardEvent) => {
      if (!['Space', 'Enter', 'ArrowRight'].includes(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
      // Space and Enter keep working on a focused button or link
      if (e.code !== 'ArrowRight' && (e.target as Element).closest('button, a')) return;
      e.preventDefault();
      if (!e.repeat) latest.current.tap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const swipe = useSwipeUp(settings.swipeUp && !open, () => setOpen('index'));

  // Opened with a click: don't keep the focus, so Space continues with the letters
  const unfocus = (e: MouseEvent<HTMLElement>) => e.detail > 0 && e.currentTarget.blur();

  return (
    <>
      <div className="app" inert={open !== null} {...swipe.handlers}>
        <header className="top">
          <a href="https://jort.dev" draggable={false}>
            <img src={banner} width="300" height="61" alt="jort.dev" draggable={false} />
          </a>
          <div className="bar">
            <h1>Phonetic</h1>
            <button className="link" onClick={(e) => (unfocus(e), setOpen('index'))}>
              Index
            </button>
            <button className="link" onClick={(e) => (unfocus(e), setOpen('settings'))}>
              Settings
            </button>
          </div>
        </header>

        <main>
          {allLearned ? (
            <div className="card message">
              <h2>All letters learned</h2>
              <p>All 26 letters are marked as learned and "Skip learned" is on.</p>
              <button className="button" onClick={() => changeSetting('skipLearned', false)}>
                Turn off "Skip learned"
              </button>
              <button className="link" onClick={() => setOpen('index')}>
                Open Index to adjust
              </button>
            </div>
          ) : session.done ? (
            <div className="card message">
              <p>Completed</p>
              <strong className="score">
                {session.deck.length} / {session.deck.length}
              </strong>
              <button className="button" onClick={(e) => (unfocus(e), restart())}>
                Start again
              </button>
            </div>
          ) : (
            <>
              <div className="status">
                <span>{settings.endless ? `Letter ${session.count + 1}` : `${session.index + 1} / ${session.deck.length}`}</span>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={learned.includes(letter)}
                  onClick={(e) => (unfocus(e), toggleLearned(letter))}
                >
                  Learned
                  <Tick on={learned.includes(letter)} />
                </button>
              </div>
              <div
                className={`card letter${session.answer ? ' answer' : ''}`}
                role="button"
                aria-live="polite"
                onClick={() => swipe.justSwiped() || tap()}
              >
                {session.answer ? wordFor(letter) : letter}
              </div>
            </>
          )}
        </main>
      </div>

      <IndexSheet
        open={open === 'index'}
        onClose={close}
        pulled={swipe.pulled}
        settings={settings}
        onChange={changeSetting}
        learned={learned}
        onToggle={toggleLearned}
      />
      <SettingsSheet
        open={open === 'settings'}
        onClose={close}
        settings={settings}
        onChange={changeSetting}
        onClearLearned={() => {
          saveLearned([]);
          if (settings.skipLearned) setSession(start(optionsFor({ learned: [] })));
        }}
        onClear={() => {
          clear();
          setSession(start({ random: false, endless: false, skipLearned: true, learned: [] }));
          close();
        }}
      />
    </>
  );
}

// Pulling the main screen up gradually opens the index, like the app drawer on a phone
function useSwipeUp(enabled: boolean, onOpen: () => void) {
  const gesture = useRef<{ x: number; y: number; lastY: number; time: number; speed: number; up: boolean } | null>(null);
  const swipedAt = useRef(0);
  const [pulled, setPulled] = useState(0);

  const onPointerDown = (e: PointerEvent) => {
    if (!enabled || e.button !== 0 || (e.target as Element).closest('button, a')) return;
    gesture.current = { x: e.clientX, y: e.clientY, lastY: e.clientY, time: Date.now(), speed: 0, up: false };
  };

  const distance = (e: PointerEvent, from: number) =>
    Math.min(1, Math.max(0, from - e.clientY) / Math.min(window.innerHeight * 0.7, 420));

  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    if (e.buttons === 0) return cancel(); // released outside the window
    const now = Date.now();
    if (now > g.time) g.speed = (e.clientY - g.lastY) / (now - g.time);
    g.lastY = e.clientY;
    g.time = now;
    const up = g.y - e.clientY;
    if (!g.up && up > 8 && up > Math.abs(e.clientX - g.x) * 1.1) {
      g.up = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (g.up) setPulled(distance(e, g.y));
  };

  const cancel = () => {
    gesture.current = null;
    setPulled(0);
  };

  const onPointerUp = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g?.up) return cancel();
    swipedAt.current = Date.now();
    const far = distance(e, g.y) >= 0.25;
    const fast = g.y - e.clientY > 30 && g.speed < -0.3;
    if (far || fast) onOpen();
    cancel();
  };

  return {
    pulled,
    justSwiped: () => Date.now() - swipedAt.current < 150,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel },
  };
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (name: keyof Settings, value: boolean) => void;
}

function IndexSheet({
  open,
  onClose,
  pulled,
  settings,
  onChange,
  learned,
  onToggle,
}: SheetProps & { pulled: number; learned: string[]; onToggle: (letter: string) => void }) {
  const [revealed, setRevealed] = useState<string[]>([]);
  useEffect(() => setRevealed([]), [open, settings.hideWords]);

  const letters = settings.hideLearned ? LETTERS.filter((letter) => !learned.includes(letter)) : LETTERS;

  return (
    <Sheet title="Index" subtitle={`${learned.length} / 26 learned`} open={open} onClose={onClose} pulled={pulled}>
      <div className="switches">
        <Switch label="Hide words" on={settings.hideWords} onChange={(on) => onChange('hideWords', on)} />
        <Switch label="Hide learned" on={settings.hideLearned} onChange={(on) => onChange('hideLearned', on)} />
      </div>
      <ul className="scroll">
        {letters.length === 0 && <li className="quiet">No letters to show: all learned letters are hidden.</li>}
        {letters.map((letter) => {
          const hidden = settings.hideWords && !revealed.includes(letter);
          const known = learned.includes(letter);
          const content = (
            <>
              <b>{letter}</b>
              <span className={hidden ? 'hidden' : ''}>{hidden ? '••••••' : wordFor(letter)}</span>
            </>
          );
          return (
            <li key={letter}>
              {settings.hideWords ? (
                <button
                  type="button"
                  className="word"
                  aria-label={hidden ? `Show the word for ${letter}` : undefined}
                  onClick={() => setRevealed(hidden ? [...revealed, letter] : revealed.filter((other) => other !== letter))}
                >
                  {content}
                </button>
              ) : (
                <div className="word">{content}</div>
              )}
              <button
                type="button"
                role="checkbox"
                aria-checked={known}
                aria-label={`Mark ${letter} as learned`}
                onClick={() => onToggle(letter)}
              >
                <Tick on={known} />
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

function SettingsSheet({
  open,
  onClose,
  settings,
  onChange,
  onClearLearned,
  onClear,
}: SheetProps & { onClearLearned: () => void; onClear: () => void }) {
  const [cleared, setCleared] = useState(false);
  useEffect(() => {
    if (!cleared) return;
    const timer = setTimeout(() => setCleared(false), 2000);
    return () => clearTimeout(timer);
  }, [cleared]);

  return (
    <Sheet title="Settings" open={open} onClose={onClose}>
      <div className="settings scroll">
        <Switch label="Random order" on={settings.random} onChange={(on) => onChange('random', on)} />
        <Switch label="Endless" on={settings.endless} onChange={(on) => onChange('endless', on)} />
        <Switch label="Skip learned" on={settings.skipLearned} onChange={(on) => onChange('skipLearned', on)} />
        <Switch label="Show answer" on={settings.showAnswer} onChange={(on) => onChange('showAnswer', on)} />
        <details>
          <summary>Advanced</summary>
          <Switch label="Swipe up for index" on={settings.swipeUp} onChange={(on) => onChange('swipeUp', on)} />
          <button type="button" className="action" onClick={() => (onClearLearned(), setCleared(true))}>
            Clear learned words
            {cleared && <span role="status">Cleared!</span>}
          </button>
          <button type="button" className="action danger" onClick={onClear}>
            Clear data
          </button>
        </details>
      </div>
    </Sheet>
  );
}
