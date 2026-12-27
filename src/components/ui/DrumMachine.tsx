import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  drumEngine, 
  type DrumSound, 
  type DrumKit, 
  type TimeSignature, 
  DRUM_KITS, 
  DRUM_PRESETS, 
  emptyPattern 
} from '../../audio/drumEngine';
import { Knob } from './Knob';
import { MetalToggle } from './MetalToggle';

interface DrumMachineProps {
  engineStarted: boolean;
}

const SOUNDS: { id: DrumSound, label: string }[] = [
  { id: 'kick', label: 'KICK' },
  { id: 'snare', label: 'SNARE' },
  { id: 'hihatClosed', label: 'HI-HAT' },
  { id: 'hihatOpen', label: 'OPEN HH' },
  { id: 'clap', label: 'CLAP' },
  { id: 'tom', label: 'TOM' },
  { id: 'shaker', label: 'SHAKER' },
  { id: 'crash', label: 'CRASH' },
];

const PRESET_CATEGORIES = Array.from(new Set(DRUM_PRESETS.map(p => p.category || 'Other')));

export const DrumMachine: React.FC<DrumMachineProps> = ({ engineStarted }) => {
  const [isPlaying, setIsPlaying] = useState(drumEngine.isPlaying);
  const [bpm, setBpm] = useState(drumEngine.bpm);
  const [swing, setSwing] = useState(drumEngine.swing);
  const [volume, setVolume] = useState(drumEngine.volume);
  const [currentKit, setCurrentKit] = useState<DrumKit>(drumEngine.currentKit);
  const [currentPreset, setCurrentPreset] = useState<string>(drumEngine.currentPreset);
  const [pattern, setPattern] = useState(drumEngine.pattern);
  const [timeSignature, setTimeSignature] = useState<TimeSignature>(drumEngine.timeSignature);
  const [bars, setBars] = useState<number>(drumEngine.bars);
  const [stepsPerBar, setStepsPerBar] = useState<number>(drumEngine.stepsPerBar);
  const [viewingBar, setViewingBar] = useState<number>(0);
  const [currentPlaybackBar, setCurrentPlaybackBar] = useState<number>(0);
  const [autoFollowBar, setAutoFollowBar] = useState<boolean>(true);
  const autoFollowBarRef = useRef(true);

  const [currentStep, setCurrentStep] = useState(0);
  const [activePads, setActivePads] = useState<Record<string, boolean>>({});
  const [mutedPads, setMutedPads] = useState<Partial<Record<DrumSound, boolean>>>({});
  const [keyboardEnabled, setKeyboardEnabled] = useState(false);
  const [keyMappings, setKeyMappings] = useState<Record<DrumSound, string>>({
    kick: 'A', snare: 'S', hihatClosed: 'D', hihatOpen: 'F', 
    clap: 'Q', tom: 'W', shaker: 'E', crash: 'R'
  });
  const [mappingPad, setMappingPad] = useState<DrumSound | null>(null);
  const [isRemapping, setIsRemapping] = useState(false);
  
  // --- BPM local editing state ---
  const [bpmInput, setBpmInput] = useState(String(drumEngine.bpm));
  const [isBpmFocused, setIsBpmFocused] = useState(false);
  const bpmRef = useRef<HTMLInputElement>(null);
  
  // --- Tap tempo ---
  const tapTimesRef = useRef<number[]>([]);

  useEffect(() => {
    autoFollowBarRef.current = autoFollowBar;
  }, [autoFollowBar]);

  // The drum engine is loaded with this component: hook it to the audio engine once started
  useEffect(() => {
    if (engineStarted) drumEngine.attachToEngine();
  }, [engineStarted]);

  useEffect(() => {
    drumEngine.setOnStateChange((state) => {
      setIsPlaying(state.isPlaying);
      setBpm(state.bpm);
      setSwing(state.swing);
      setVolume(state.volume);
      setCurrentKit(state.currentKit);
      setCurrentPreset(state.currentPreset);
      setPattern(state.pattern);
      setMutedPads(state.muted);
      setTimeSignature(state.timeSignature);
      setBars(state.bars);
      setStepsPerBar(state.stepsPerBar);
      // Only update bpmInput when not actively editing
      if (!isBpmFocused) {
        setBpmInput(String(state.bpm));
      }
    });
    
    drumEngine.setOnStep((step, currentBar) => {
      setCurrentStep(step);
      setCurrentPlaybackBar(currentBar);
      if (autoFollowBarRef.current) {
        setViewingBar(currentBar);
      }
    });

    const triggerSound = (mapKey: string) => {
      const soundId = (Object.keys(keyMappings) as DrumSound[]).find(k => keyMappings[k] === mapKey);
      if (soundId) {
          drumEngine.playSound(soundId);
          setActivePads(prev => ({ ...prev, [soundId]: true }));
          setTimeout(() => {
              setActivePads(prev => ({ ...prev, [soundId]: false }));
          }, 100);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (mappingPad) {
          e.preventDefault();
          e.stopPropagation();
          const key = e.key === ' ' ? 'SPACE' : e.key.toUpperCase();
          setKeyMappings(prev => ({ ...prev, [mappingPad]: key }));
          setMappingPad(null);
          return;
      }
      
      if (!engineStarted || !keyboardEnabled) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;

      const key = e.key === ' ' ? 'SPACE' : e.key.toUpperCase();
      if (!e.repeat) triggerSound(key);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (mappingPad) {
          e.preventDefault();
          e.stopPropagation();
          const btnMap = ['LCLICK', 'MCLICK', 'RCLICK', 'MOUSE4', 'MOUSE5'];
          const mapKey = btnMap[e.button] || `MOUSE${e.button}`;
          setKeyMappings(prev => ({ ...prev, [mappingPad]: mapKey }));
          setMappingPad(null);
          return;
      }
      
      if (!engineStarted || !keyboardEnabled) return;
      const btnMap = ['LCLICK', 'MCLICK', 'RCLICK', 'MOUSE4', 'MOUSE5'];
      const mapKey = btnMap[e.button] || `MOUSE${e.button}`;
      triggerSound(mapKey);
    };
    
    const handleContextMenu = (e: MouseEvent) => {
       if (mappingPad || keyboardEnabled) {
          const isRightClickMapped = Object.values(keyMappings).includes('RCLICK');
          if (mappingPad || isRightClickMapped) {
              e.preventDefault();
          }
       }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('mousedown', handleMouseDown, { capture: true });
    window.addEventListener('contextmenu', handleContextMenu, { capture: true });

    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('mousedown', handleMouseDown, { capture: true });
      window.removeEventListener('contextmenu', handleContextMenu, { capture: true });
    };
  }, [engineStarted, keyboardEnabled, mappingPad, keyMappings, isBpmFocused]);

  const handleTogglePlay = () => {
    if (!engineStarted) return;
    drumEngine.toggle();
  };
  
  const handlePresetChange = (presetId: string) => {
      setCurrentPreset(presetId);
      const preset = DRUM_PRESETS.find(p => p.id === presetId);
      if (preset) {
        drumEngine.loadPreset(preset);
      }
  };

  const commitBpm = useCallback(() => {
    const val = Math.min(240, Math.max(40, parseInt(bpmInput) || 120));
    drumEngine.setBpm(val);
    setBpmInput(String(val));
    setIsBpmFocused(false);
  }, [bpmInput]);

  const handleBpmKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // Prevent drum key mapping from intercepting
    if (e.key === 'Enter') {
      commitBpm();
      bpmRef.current?.blur();
    } else if (e.key === 'Escape') {
      setBpmInput(String(bpm));
      setIsBpmFocused(false);
      bpmRef.current?.blur();
    }
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const taps = tapTimesRef.current;
    // Reset if last tap was > 2 seconds ago
    if (taps.length > 0 && now - taps[taps.length - 1] > 2000) {
      tapTimesRef.current = [];
    }
    taps.push(now);
    // Keep last 6 taps
    if (taps.length > 6) taps.shift();
    if (taps.length >= 2) {
      const intervals = [];
      for (let i = 1; i < taps.length; i++) {
        intervals.push(taps[i] - taps[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const newBpm = Math.round(60000 / avgInterval);
      const clamped = Math.min(240, Math.max(40, newBpm));
      drumEngine.setBpm(clamped);
    }
  };

  const handleClearPattern = () => {
    drumEngine.setPattern(emptyPattern(drumEngine.totalSteps));
    setCurrentPreset('empty');
  };

  const safeViewingBar = viewingBar < bars ? viewingBar : 0;
  const stepOffset = safeViewingBar * stepsPerBar;
  const visibleSteps = Array.from({ length: stepsPerBar }, (_, i) => stepOffset + i);

  const isBeatStep = useCallback((stepInBar: number) => {
    if (timeSignature === '6/8') {
      return stepInBar % 3 === 0;
    }
    return stepInBar % 4 === 0;
  }, [timeSignature]);

  return (
    <div className={`drum-machine-panel kit-${currentKit}`}>
      {/* ═══ Row 1: Transport + Controls ═══ */}
      <div className="dm-row-1">
        <div className="dm-transport">
          <div className="drum-title">
            <div className={`module-led red-led ${isPlaying ? 'active' : ''}`} />
            <span>DRUM MACHINE</span>
          </div>
          <button 
              className={`drum-play-btn ${isPlaying ? 'active' : ''}`}
              onClick={handleTogglePlay}
              disabled={!engineStarted}
          >
              {isPlaying ? '⏹ STOP' : '▶ PLAY'}
          </button>
        </div>

        <div className="dm-tempo">
          <div className="drum-control-group">
            <label>BPM</label>
            <input 
                ref={bpmRef}
                type="text"
                inputMode="numeric"
                className="dm-bpm-input"
                value={isBpmFocused ? bpmInput : bpm}
                onFocus={() => { setIsBpmFocused(true); setBpmInput(String(bpm)); }}
                onBlur={commitBpm}
                onChange={e => setBpmInput(e.target.value.replace(/[^0-9]/g, ''))}
                onKeyDown={handleBpmKeyDown}
            />
          </div>
          <button className="dm-tap-btn" onClick={handleTapTempo} disabled={!engineStarted}>
            TAP
          </button>
          <div className="drum-control-group dm-swing-group">
            <label>SWING</label>
            <input 
                type="range" 
                value={swing * 100} 
                onChange={e => drumEngine.setSwing(Number(e.target.value) / 100)}
                min={0} max={100}
            />
            <span className="dm-swing-val">{Math.round(swing * 100)}%</span>
          </div>
        </div>

        <div className="dm-selectors">
          <div className="drum-control-group">
            <label>KIT</label>
            <select value={currentKit} onChange={e => drumEngine.setKit(e.target.value as DrumKit)}>
                {DRUM_KITS.map(k => (
                    <option key={k.id} value={k.id}>{k.name}</option>
                ))}
            </select>
          </div>
          <div className="drum-control-group">
            <label>PATTERN</label>
            <select 
              value={currentPreset} 
              onChange={e => handlePresetChange(e.target.value)}
              className="dm-pattern-select"
            >
                {PRESET_CATEGORIES.map(cat => (
                  <optgroup key={cat} label={cat}>
                    {DRUM_PRESETS.filter(p => (p.category || 'Other') === cat).map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.bpm ? `• ${p.bpm} BPM` : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
            </select>
          </div>
          <button className="dm-clear-btn" onClick={handleClearPattern} disabled={!engineStarted}>
            CLEAR
          </button>
        </div>

        <div className="dm-mapping-toggles">
          <MetalToggle active={keyboardEnabled} onChange={setKeyboardEnabled} label="KEY MAP" title="Enable/Disable Keyboard Drumming" />
          <MetalToggle active={isRemapping} onChange={setIsRemapping} label="REMAP" title="Click a pad, then press a key/button to map" />
        </div>
      </div>

      {/* ═══ Row 2: Pads + Sequencer ═══ */}
      <div className="dm-row-2">
        <div className="dm-pads-col">
            <div className="drum-pads-grid">
                {SOUNDS.map((s) => (
                    <button 
                        key={s.id} 
                        className={`drum-pad ${activePads[s.id] ? 'hit' : ''} ${mappingPad === s.id ? 'mapping' : ''} ${mutedPads[s.id] ? 'muted-pad' : ''}`}
                        onMouseDown={(e) => { 
                            if(!engineStarted) return;
                            if (isRemapping) {
                                e.stopPropagation();
                                e.preventDefault();
                                setMappingPad(s.id);
                            } else {
                                drumEngine.playSound(s.id);
                            }
                        }}
                        disabled={!engineStarted}
                    >
                        <span className="pad-key">{mappingPad === s.id ? '?' : keyMappings[s.id]}</span>
                        <span className="pad-label">{s.label}</span>
                    </button>
                ))}
            </div>
            <div className="drum-vol-knob">
                <Knob label="DRUM VOL" min={0} max={127} value={volume} onChange={v => drumEngine.setVolume(v)} size={36} />
            </div>
        </div>
        
        <div className="drum-sequencer-section">
            {/* ─── Compás / Bars Toolbar ─── */}
            <div className="dm-bar-toolbar">
                <div className="dm-bar-tool-group">
                    <label>COMPÁS</label>
                    <select 
                        value={timeSignature} 
                        onChange={e => drumEngine.setTimeSignature(e.target.value as TimeSignature)}
                        className="dm-timesig-select"
                        disabled={!engineStarted}
                    >
                        <option value="4/4">4/4 (16)</option>
                        <option value="3/4">3/4 (Vals • 12)</option>
                        <option value="6/8">6/8 (Worship • 12)</option>
                        <option value="5/4">5/4 (Odd • 20)</option>
                    </select>
                </div>

                <div className="dm-bar-tool-group">
                    <label>COMPASES</label>
                    <div className="dm-bars-btn-group">
                        <button 
                            className={`dm-bar-btn ${bars === 1 ? 'active' : ''}`}
                            onClick={() => drumEngine.setBars(1)}
                            disabled={!engineStarted}
                        >
                            1 COMPÁS
                        </button>
                        <button 
                            className={`dm-bar-btn ${bars === 2 ? 'active' : ''}`}
                            onClick={() => drumEngine.setBars(2)}
                            disabled={!engineStarted}
                        >
                            2 COMPASES
                        </button>
                    </div>
                </div>

                {bars > 1 && (
                    <div className="dm-bar-pages-group">
                        <div className="dm-page-tabs">
                            <button 
                                className={`dm-page-tab ${safeViewingBar === 0 ? 'viewing' : ''} ${currentPlaybackBar === 0 && isPlaying ? 'playing' : ''}`}
                                onClick={() => { setViewingBar(0); setAutoFollowBar(false); }}
                                title="Ver y editar Compás 1"
                            >
                                <span className={`bar-led ${currentPlaybackBar === 0 && isPlaying ? 'lit' : ''}`} />
                                COMPÁS 1
                            </button>
                            <button 
                                className={`dm-page-tab ${safeViewingBar === 1 ? 'viewing' : ''} ${currentPlaybackBar === 1 && isPlaying ? 'playing' : ''}`}
                                onClick={() => { setViewingBar(1); setAutoFollowBar(false); }}
                                title="Ver y editar Compás 2"
                            >
                                <span className={`bar-led ${currentPlaybackBar === 1 && isPlaying ? 'lit' : ''}`} />
                                COMPÁS 2
                            </button>
                        </div>

                        <button 
                            className={`dm-follow-btn ${autoFollowBar ? 'active' : ''}`}
                            onClick={() => setAutoFollowBar(!autoFollowBar)}
                            title="Seguir automáticamente el compás que está sonando"
                        >
                            {autoFollowBar ? '● AUTO' : '○ SEGUIR'}
                        </button>

                        <button 
                            className="dm-copy-btn"
                            onClick={() => drumEngine.copyBar1ToBar2()}
                            title="Copiar compás 1 al compás 2"
                            disabled={!engineStarted}
                        >
                            ⎘ COPIAR 1→2
                        </button>

                        <button 
                            className="dm-clear-bar-btn"
                            onClick={() => drumEngine.clearBar(safeViewingBar)}
                            title={`Limpiar solo el compás ${safeViewingBar + 1}`}
                            disabled={!engineStarted}
                        >
                            ✕ C{safeViewingBar + 1}
                        </button>
                    </div>
                )}
            </div>

            <div className="sequencer-headers">
                <div className="seq-spacer">
                    {bars > 1 && (
                        <span className="seq-bar-badge" title={`Editando Compás ${safeViewingBar + 1}`}>
                            C{safeViewingBar + 1}
                        </span>
                    )}
                </div>
                {visibleSteps.map((s, idx) => {
                    const isBeat = isBeatStep(idx);
                    const isCurrent = currentStep === s && isPlaying;
                    return (
                        <div 
                            key={`header-${s}`} 
                            className={`seq-step-header ${isBeat ? 'beat' : ''} ${isCurrent ? 'active' : ''}`}
                            title={`Paso ${s + 1} (${timeSignature}, Compás ${safeViewingBar + 1})`}
                        >
                            {idx + 1}
                        </div>
                    );
                })}
            </div>
            
            {SOUNDS.map(sound => (
                <div key={sound.id} className={`seq-row ${mutedPads[sound.id] ? 'row-muted' : ''}`}>
                    <div className="seq-row-label">
                        <button 
                            className={`mute-btn ${mutedPads[sound.id] ? 'muted' : ''}`}
                            onClick={() => drumEngine.toggleMute(sound.id)}
                            title="Mute Track"
                        >M</button>
                        <span>{sound.label}</span>
                    </div>
                    <div className="seq-steps">
                        {visibleSteps.map((step, idx) => {
                            const isActive = pattern[sound.id]?.[step]?.active || false;
                            const isBeat = isBeatStep(idx);
                            const isCurrent = currentStep === step && isPlaying;
                            return (
                                <button
                                    key={`${sound.id}-${step}`}
                                    className={`seq-step-btn ${isActive ? 'active' : ''} ${isBeat ? 'beat' : ''} ${isCurrent ? 'current' : ''}`}
                                    onClick={() => drumEngine.toggleStep(sound.id, step)}
                                    disabled={!engineStarted}
                                    title={`${sound.label} - Paso ${step + 1}`}
                                />
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
};
