import React from 'react';

interface RemoteBannerProps {
  sessionCode: string;
  connected: boolean;
  onExitRemote: () => void;
}

export const RemoteBanner: React.FC<RemoteBannerProps> = ({
  sessionCode,
  connected,
  onExitRemote,
}) => {
  return (
    <div className="remote-surface-banner">
      <div className="remote-surface-info">
        <span className={`remote-led ${connected ? 'connected' : 'reconnecting'}`} />
        <span className="remote-surface-title">
          TABLET TOUCH SURFACE — CONTROLLING LAPTOP ({sessionCode})
        </span>
        <span className="remote-surface-badge">
          {connected ? 'WIRELESS SYNC ACTIVE' : 'CONNECTING...'}
        </span>
      </div>
      <button className="remote-exit-btn" onClick={onExitRemote}>
        STANDALONE MODE
      </button>
    </div>
  );
};
