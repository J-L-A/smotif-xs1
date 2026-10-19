import React from 'react';

interface RemoteBannerProps {
  sessionCode: string;
  connected: boolean;
  noteActive?: boolean;
  patchName?: string;
  onExitRemote: () => void;
}

export const RemoteBanner: React.FC<RemoteBannerProps> = ({
  sessionCode,
  connected,
  noteActive = false,
  patchName = '',
  onExitRemote,
}) => {
  return (
    <div className="remote-surface-banner">
      <div className="remote-surface-info">
        <span className={`remote-led ${connected ? 'connected' : 'reconnecting'} ${noteActive ? 'note-active' : ''}`} />
        <span className="remote-surface-title">
          ROOM {sessionCode}
        </span>
        <span className="remote-surface-badge">
          {connected ? (patchName ? patchName.toUpperCase() : 'CONNECTED') : 'CONNECTING...'}
        </span>
      </div>
      <button className="remote-exit-btn" onClick={onExitRemote} title="Exit controller mode and return to standalone synth">
        EXIT
      </button>
    </div>
  );
};
