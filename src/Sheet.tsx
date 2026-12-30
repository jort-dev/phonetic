import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode, type TouchEvent } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  open: boolean;
  onClose: () => void;
  pulled?: number; // 0 to 1: how far it's being pulled up from the main screen
  children: ReactNode;
}

// A panel from the bottom (on a phone) or in the middle (on a desktop). Drag it down, tap next to it or press Escape to close it.
export function Sheet({ title, subtitle, open, onClose, pulled = 0, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; y: number; time: number; speed: number; distance: number; scroller: Element | null } | null>(null);
  const dragged = useRef(false);
  const [offset, setOffset] = useState<number | null>(null); // null = not dragging

  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const begin = (y: number, target: Element) => {
    dragged.current = false;
    if (!open || target.closest('button')) return;
    drag.current = { start: y, y, time: Date.now(), speed: 0, distance: 0, scroller: target.closest('.scroll') };
  };

  const move = (y: number) => {
    const d = drag.current;
    if (!d) return;
    const now = Date.now();
    if (now > d.time) d.speed = (y - d.y) / (now - d.time);
    d.y = y;
    d.time = now;
    if (d.scroller && d.scroller.scrollTop > 0) d.start = y; // the list scrolls first
    const pull = y - d.start;
    d.distance = pull > 0 ? pull : d.scroller ? 0 : pull * 0.15;
    if (Math.abs(pull) > 5) dragged.current = true;
    setOffset(d.distance || null);
  };

  const end = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setOffset(null);
    if (d.distance >= 50 || (d.distance >= 20 && d.speed > 0.35)) onClose();
  };

  // The mouse can leave the panel while dragging, so listen everywhere
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    begin(e.clientY, e.target as Element);
    if (!drag.current) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener('pointermove', (event) => move(event.clientY), { signal });
    for (const type of ['pointerup', 'pointercancel']) {
      window.addEventListener(type, () => (listeners.abort(), end()), { signal });
    }
  };

  const onClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget && !dragged.current) onClose();
  };

  const moving = offset !== null || (!open && pulled > 0);
  const visible = open ? 1 - Math.max(0, offset ?? 0) / 400 : pulled;

  return (
    <div
      className={`backdrop${open || pulled ? ' shown' : ''}${moving ? ' moving' : ''}`}
      style={{ opacity: Math.max(0, visible) }}
      inert={!open}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onTouchStart={(e: TouchEvent) => begin(e.touches[0].clientY, e.target as Element)}
      onTouchMove={(e: TouchEvent) => move(e.touches[0].clientY)}
      onTouchEnd={end}
      onTouchCancel={end}
    >
      <div
        ref={panel}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={{ transform: open ? `translateY(${offset ?? 0}px)` : `translateY(${(1 - pulled) * 100}%)` }}
      >
        <div className="grip" />
        <header>
          <h2>{title}</h2>
          {subtitle && <p className="quiet">{subtitle}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)}>
      {label}
    </button>
  );
}

export function Tick({ on }: { on: boolean }) {
  return (
    <span className={`tick${on ? ' on' : ''}`}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="m3.5 8.5 3 3 6-7" />
      </svg>
    </span>
  );
}
