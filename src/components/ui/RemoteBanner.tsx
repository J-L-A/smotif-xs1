import React from 'react';
import type { RemoteLinkStatus } from '../../services/remote';

interface RemoteBannerProps {
  sessionCode: string;
  status: RemoteLinkStatus;
  noteActive?: boolean;
  patchName?: string;
  onExitRemote: () => void;
}

const STATUS_TEXT: Record<RemoteLinkStatus, string> = {
  connecting: 'CONNECTING…',
  waiting: 'WAITING FOR HOST…',
  connected: 'CONNECTED',
  lost: 'HOST NOT RESPONDING',
};

/** ABCDEFGH -> ABCD-EFGH, the way the host shows the code */
const formatCode = (code: string) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

export const RemoteBanner: React.FC<RemoteBannerProps> = ({
  sessionCode,
  status,
  noteActive = false,
  patchName = '',
  onExitRemote,
}) => {
  const connected = status === 'connected';
  return (
    <div className={`remote-surface-banner status-${status}`} role="status" aria-live="polite">
      <div className="remote-surface-info">
        <span className={`remote-led ${connected ? 'connected' : 'reconnecting'} ${noteActive ? 'note-active' : ''}`} />
        <span className="remote-surface-title">ROOM {formatCode(sessionCode)}</span>
        <span className="remote-surface-badge">{STATUS_TEXT[status]}</span>
        {connected && patchName && <span className="remote-surface-patch">{patchName}</span>}
      </div>
      <button className="remote-exit-btn" onClick={onExitRemote} title="Exit controller mode and return to standalone synth">
        EXIT
      </button>
    </div>
  );
};
