import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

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

  if (!isOpen) return null;

  const remoteUrl = `${window.location.origin}/?remote=true&session=${sessionCode}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(remoteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length >= 6) {
      window.location.href = `/?remote=true&session=${joinCode.trim().toUpperCase()}`;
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
              WIRELESS TABLET CONTROLLER
            </div>
            <div className="modal-subtitle">PAIR YOUR TABLET OR PHONE AS A ZERO-LATENCY TOUCH SURFACE</div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Content */}
        <div className="remote-modal-body">
          {/* QR Code Container */}
          <div className="qr-container-card">
            <div className="qr-code-wrapper">
              <QRCodeSVG
                value={remoteUrl}
                size={180}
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
                  {connectedCount > 0 ? `● ${connectedCount} CONTROLLER CONNECTED` : '○ WAITING FOR TABLET'}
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
              <div className="session-code-digits">{sessionCode}</div>
              <button className="copy-link-btn" onClick={handleCopy}>
                {copied ? 'COPIED TO CLIPBOARD' : 'COPY DIRECT LINK'}
              </button>
            </div>

            <div className="remote-perf-banner" style={{ marginBottom: 0 }}>
              <div className="perf-title">Manual Controller Login</div>
              <form onSubmit={handleJoin} style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <input 
                  type="text" 
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Enter 6-letter code"
                  maxLength={6}
                  style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc', textTransform: 'uppercase', fontSize: '12px', fontWeight: 'bold', textAlign: 'center' }}
                />
                <button type="submit" disabled={joinCode.length < 6} style={{ padding: '8px 12px', background: '#00838f', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', cursor: joinCode.length < 6 ? 'not-allowed' : 'pointer', opacity: joinCode.length < 6 ? 0.5 : 1 }}>
                  JOIN
                </button>
              </form>
            </div>
          </div>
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
