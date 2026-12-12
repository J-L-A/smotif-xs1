import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { SESSION_CODE_LENGTH, isValidSessionCode, normalizeSessionCode } from '../../services/remoteCrypto';

// The desktop app runs from file://, which a phone can't open. Point remotes
// at the hosted web app instead.
const PUBLIC_APP_URL = 'https://smotif.web.app';
const appBaseUrl = () =>
  /^https?:$/.test(window.location.protocol) ? window.location.origin : PUBLIC_APP_URL;

/** "ABCDEFGH" → "ABCD-EFGH" for easier reading. */
const formatCode = (code: string) =>
  code.length === SESSION_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;

interface RemoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionCode: string;
  connectedCount: number;
  onRegenerateCode: () => void;
}

export const RemoteModal: React.FC<RemoteModalProps> = ({
  isOpen,
  onClose,
  sessionCode,
  connectedCount,
  onRegenerateCode,
}) => {
  const [copied, setCopied] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  // On mobile devices, default to 'join' tab so the user can immediately type the host's code
  const [mode, setMode] = useState<'join' | 'host'>(() => {
    return window.innerWidth < 768 ? 'join' : 'host';
  });

  if (!isOpen) return null;

  const remoteUrl = `${appBaseUrl()}/?remote=true&session=${sessionCode}`;
  const cleanJoinCode = normalizeSessionCode(joinCode);
  const canJoin = isValidSessionCode(cleanJoinCode);

  const handleCopy = () => {
    navigator.clipboard.writeText(remoteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (canJoin) {
      window.location.href = `${appBaseUrl()}/?remote=true&session=${cleanJoinCode}`;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content remote-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ marginRight: 6 }}>
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
              WIRELESS REMOTE CONTROLLER
            </div>
            <div className="modal-subtitle">PLAY SOUNDS, PADS, KEYS &amp; FADERS WIRELESSLY OVER MULTI-TOUCH</div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Tab Switcher */}
        <div className="settings-tabs" style={{ padding: '0 20px', borderBottom: '1px solid #e0dbd3' }}>
          <button 
            className={`settings-tab-btn ${mode === 'join' ? 'active' : ''}`}
            onClick={() => setMode('join')}
          >
            📱 USE AS CONTROLLER
          </button>
          <button 
            className={`settings-tab-btn ${mode === 'host' ? 'active' : ''}`}
            onClick={() => setMode('host')}
          >
            💻 HOST PAIRING CODE (QR)
          </button>
        </div>

        {/* Content */}
        <div className="remote-modal-body" style={{ flexDirection: mode === 'join' ? 'column' : undefined }}>
          {mode === 'join' ? (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="remote-perf-banner" style={{ background: '#e0f7fa', borderColor: '#80deea' }}>
                <div className="perf-title" style={{ fontSize: '13px' }}>📱 Control SMOTIF from this Phone</div>
                <div className="perf-desc" style={{ fontSize: '11px', color: '#006064' }}>
                  Enter the 8-character <strong>Stage Session Code</strong> shown on your computer or host device. Your phone will transform into a zero-latency wireless touch controller playing the computer's sound engine.
                </div>
              </div>

              <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label style={{ fontSize: '10.5px', fontWeight: 800, color: '#666', letterSpacing: '0.8px' }}>
                  COMPUTER'S SESSION CODE:
                </label>
                <input 
                  type="text" 
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="E.G. K7QM-2XPA"
                  maxLength={10}
                  autoFocus
                  style={{
                    padding: '14px',
                    borderRadius: '6px',
                    border: '2px solid #00acc1',
                    textTransform: 'uppercase',
                    fontSize: '20px',
                    fontWeight: '800',
                    textAlign: 'center',
                    letterSpacing: '5px',
                    fontFamily: "'JetBrains Mono', monospace",
                    background: '#fbfaf8',
                    color: '#00838f'
                  }}
                />
                <button 
                  type="submit" 
                  disabled={!canJoin}
                  style={{
                    padding: '12px 18px',
                    background: '#00838f',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '13px',
                    fontWeight: '800',
                    cursor: canJoin ? 'pointer' : 'not-allowed',
                    opacity: canJoin ? 1 : 0.5,
                    letterSpacing: '0.8px',
                    boxShadow: '0 3px 8px rgba(0,131,143,0.3)',
                    transition: 'all 0.15s'
                  }}
                >
                  CONNECT AS WIRELESS CONTROLLER
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* QR Code Container */}
              <div className="qr-container-card">
                <div className="qr-code-wrapper">
                  <QRCodeSVG
                    value={remoteUrl}
                    size={170}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#1a1a1a"
                    marginSize={2}
                  />
                </div>
                <div className="qr-hint">Scan with iPad / Phone camera to pair instantly</div>
              </div>

              {/* Session Details */}
              <div className="remote-details-col">
                <div className="remote-status-card">
                  <div className="remote-status-label">Live Connection Status</div>
                  <div className="remote-status-value">
                    <span className={`badge-pill ${connectedCount > 0 ? 'badge-green' : 'badge-cyan'}`}>
                      {connectedCount > 0 ? `● ${connectedCount} CONTROLLER CONNECTED` : '○ WAITING FOR CONTROLLER'}
                    </span>
                  </div>
                </div>

                <div className="session-code-card">
                  <div className="session-code-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="session-code-label">STAGE SESSION CODE</div>
                    <button 
                      className="regenerate-btn" 
                      onClick={onRegenerateCode}
                      title="Generate a fresh session code"
                      style={{ background: 'none', border: 'none', color: '#00bcd4', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer', padding: 0 }}
                    >
                      REGENERATE
                    </button>
                  </div>
                  <div className="session-code-digits">{formatCode(sessionCode)}</div>
                  <button className="copy-link-btn" onClick={handleCopy}>
                    {copied ? 'COPIED TO CLIPBOARD' : 'COPY DIRECT LINK'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="modal-btn-primary" onClick={onClose}>
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
