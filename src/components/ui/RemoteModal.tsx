import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface RemoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionCode: string;
  connectedCount: number;
}

export const RemoteModal: React.FC<RemoteModalProps> = ({
  isOpen,
  onClose,
  sessionCode,
  connectedCount,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const remoteUrl = `${window.location.origin}/?remote=true&session=${sessionCode}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(remoteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
              <div className="session-code-label">STAGE SESSION CODE</div>
              <div className="session-code-digits">{sessionCode}</div>
              <button className="copy-link-btn" onClick={handleCopy}>
                {copied ? 'COPIED TO CLIPBOARD' : 'COPY DIRECT LINK'}
              </button>
            </div>

            <div className="remote-perf-banner">
              <div className="perf-title">Zero Stage Latency Architecture</div>
              <p className="perf-desc">
                Your laptop handles 100% of the WebAudio sound generation. The connected tablet uses <strong>0% audio CPU</strong> and acts purely as an ultra-responsive wireless touch controller.
              </p>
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
