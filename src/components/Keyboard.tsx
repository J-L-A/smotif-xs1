import React, { useState, useEffect, useCallback, useRef } from 'react';
import { engine } from '../audio/engine';
import { arpeggiator } from '../audio/arpeggiator';
import { remoteService } from '../services/remote';

interface KeyboardProps {
  startOctave?: number;
  numOctaves?: number;
  isRemote?: boolean;
  onNoteActivity?: () => void;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// QWERTY mapping: bottom row = natural notes, top row = sharps
const QWERTY_MAP: Record<string, number> = {
  'a': 0, 'w': 1, 's': 2, 'e': 3, 'd': 4,
  'f': 5, 't': 6, 'g': 7, 'y': 8, 'h': 9, 'u': 10, 'j': 11,
  'k': 12, 'o': 13, 'l': 14, 'p': 15, ';': 16,
  "'": 17, ']': 18,
};

export const Keyboard: React.FC<KeyboardProps> = ({
  startOctave = 3,
  numOctaves = 4,
  isRemote = false,
  onNoteActivity,
}) => {
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const activeRef = useRef<Set<number>>(new Set());
  const pointerMap = useRef<Map<number, number>>(new Map());
  const keyboardContainerRef = useRef<HTMLDivElement>(null);

  const [octaveShift, setOctaveShift] = useState(0);
  const [responsiveOctaves, setResponsiveOctaves] = useState(() => {
    if (typeof window !== 'undefined' && !isRemote) {
      if (window.innerWidth < 640) return 2;
      if (window.innerWidth < 1024) return 3;
    }
    return numOctaves;
  });

  useEffect(() => {
    const handleResize = () => {
      if (isRemote) {
        setResponsiveOctaves(numOctaves);
        return;
      }
      if (window.innerWidth < 640) {
        setResponsiveOctaves(2);
      } else if (window.innerWidth < 1024) {
        setResponsiveOctaves(3);
      } else {
        setResponsiveOctaves(numOctaves);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [numOctaves, isRemote]);

  // Sync with engine notes (e.g. MIDI controller, arpeggiator)
  useEffect(() => {
    if (isRemote) return; // Remote mode receives state differently, or doesn't need this
    return engine.addNoteListener((note, isOn) => {
      if (isOn) {
        activeRef.current.add(note);
      } else {
        activeRef.current.delete(note);
      }
      setActiveNotes(new Set(activeRef.current));
    });
  }, [isRemote]);

  const effectiveStartOctave = Math.max(1, Math.min(6, startOctave + octaveShift));
  const baseMidi = (effectiveStartOctave + 1) * 12; // C3 = MIDI 48

  const triggerNote = useCallback((midi: number) => {
    if (activeRef.current.has(midi)) return;
    activeRef.current.add(midi);
    if (isRemote) {
      onNoteActivity?.();
      if (navigator.vibrate) navigator.vibrate(10);
      remoteService.sendToHost({ type: 'NOTE_ON', note: midi, velocity: 100 });
      setActiveNotes(new Set(activeRef.current));
      return;
    }
    const consumed = arpeggiator.handleNoteOn(midi, 100);
    if (!consumed) {
      engine.noteOn(midi, 100);
    }
    setActiveNotes(new Set(activeRef.current));
  }, [isRemote, onNoteActivity]);

  const releaseNoteByMidi = useCallback((midi: number) => {
    if (!activeRef.current.has(midi)) return;
    activeRef.current.delete(midi);
    if (isRemote) {
      remoteService.sendToHost({ type: 'NOTE_OFF', note: midi });
      setActiveNotes(new Set(activeRef.current));
      return;
    }
    const consumed = arpeggiator.handleNoteOff(midi);
    if (!consumed) {
      engine.noteOff(midi);
    }
    setActiveNotes(new Set(activeRef.current));
  }, [isRemote]);

  // Keyboard input (QWERTY)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey) return;
      const offset = QWERTY_MAP[e.key.toLowerCase()];
      if (offset !== undefined) {
        triggerNote(baseMidi + offset);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const offset = QWERTY_MAP[e.key.toLowerCase()];
      if (offset !== undefined) {
        releaseNoteByMidi(baseMidi + offset);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [baseMidi, triggerNote, releaseNoteByMidi]);

  // Touch / Pointer Event Handlers for multi-touch and glissando on Touchscreens
  const getMidiFromPoint = (clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    if (!el) return null;
    const keyEl = el.closest('[data-midi]') as HTMLElement | null;
    if (keyEl && keyEl.dataset.midi) {
      return parseInt(keyEl.dataset.midi, 10);
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const midi = getMidiFromPoint(e.clientX, e.clientY);
    if (midi !== null) {
      pointerMap.current.set(e.pointerId, midi);
      triggerNote(midi);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerMap.current.has(e.pointerId)) return;
    e.preventDefault();
    const currentMidi = pointerMap.current.get(e.pointerId);
    const newMidi = getMidiFromPoint(e.clientX, e.clientY);

    if (newMidi !== null && newMidi !== currentMidi) {
      if (currentMidi !== undefined) {
        releaseNoteByMidi(currentMidi);
      }
      pointerMap.current.set(e.pointerId, newMidi);
      triggerNote(newMidi);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const midi = pointerMap.current.get(e.pointerId);
    if (midi !== undefined) {
      releaseNoteByMidi(midi);
      pointerMap.current.delete(e.pointerId);
    }
  };

  useEffect(() => {
    const handleGlobalPointerUp = (e: PointerEvent) => {
      const midi = pointerMap.current.get(e.pointerId);
      if (midi !== undefined) {
        releaseNoteByMidi(midi);
        pointerMap.current.delete(e.pointerId);
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerUp);
    };
  }, [releaseNoteByMidi]);

  // Build the keyboard
  const whiteKeys: { midi: number; note: string; octave: number }[] = [];
  const blackKeys: { midi: number; note: string; octave: number; leftPercent: number }[] = [];

  for (let o = 0; o < responsiveOctaves; o++) {
    for (let i = 0; i < 12; i++) {
      const midi = baseMidi + o * 12 + i;
      const note = NOTE_NAMES[i];
      const octave = effectiveStartOctave + o;

      if (note.includes('#')) {
        const whitesBefore = whiteKeys.length;
        const totalWhites = responsiveOctaves * 7;
        const leftPercent = ((whitesBefore - 0.35) / totalWhites) * 100;
        blackKeys.push({ midi, note, octave, leftPercent });
      } else {
        whiteKeys.push({ midi, note, octave });
      }
    }
  }

  const totalWhites = whiteKeys.length;
  const whiteWidthPercent = 100 / totalWhites;

  return (
    <div
      className="keyboard-wrapper"
      style={{ width: '100%', minWidth: '100%', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {/* Mobile Octave Switcher (shown when keyboard is compact) */}
      {responsiveOctaves < 4 && (
        <div className="mobile-octave-bar">
          <button
            className="mobile-oct-btn"
            onClick={() => setOctaveShift((prev) => Math.max(-2, prev - 1))}
            disabled={effectiveStartOctave <= 1}
            title="Lower Octave"
          >
            ◀ OCT -
          </button>
          <span className="mobile-oct-label">C{effectiveStartOctave} – C{effectiveStartOctave + responsiveOctaves}</span>
          <button
            className="mobile-oct-btn"
            onClick={() => setOctaveShift((prev) => Math.min(3, prev + 1))}
            disabled={effectiveStartOctave >= 6}
            title="Higher Octave"
          >
            OCT + ▶
          </button>
        </div>
      )}

      <div
        className="keyboard"
        ref={keyboardContainerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{ position: 'relative', width: '100%', minWidth: '100%', height: '148px', touchAction: 'none' }}
      >
        {/* White keys */}
        {whiteKeys.map((k, idx) => (
          <div
            key={`w-${k.midi}`}
            data-midi={k.midi}
            className={`key white ${activeNotes.has(k.midi) ? 'active' : ''}`}
            style={{
              position: 'absolute',
              left: `${idx * whiteWidthPercent}%`,
              width: `${whiteWidthPercent}%`,
              height: '100%',
              touchAction: 'none',
            }}
          >
            {k.note === 'C' && (
              <span className="key-label">{k.note}{k.octave}</span>
            )}
          </div>
        ))}

        {/* Black keys */}
        {blackKeys.map((k) => (
          <div
            key={`b-${k.midi}`}
            data-midi={k.midi}
            className={`key black ${activeNotes.has(k.midi) ? 'active' : ''}`}
            style={{
              position: 'absolute',
              left: `${k.leftPercent}%`,
              width: `${whiteWidthPercent * 0.6}%`,
              height: '62%',
              touchAction: 'none',
            }}
          />
        ))}
      </div>
    </div>
  );
};

