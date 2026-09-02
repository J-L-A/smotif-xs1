import { Peer, type DataConnection } from 'peerjs';

export type RemoteMessage =
  | { type: 'STATE_SYNC'; payload: any }
  | { type: 'REQUEST_SYNC' }
  | { type: 'SET_PATCH'; patchId: string }
  | { type: 'SET_LAYER_VOL'; layerIndex: number; volume: number }
  | { type: 'SET_LAYER_REVERB'; layerIndex: number; reverbSend: number }
  | { type: 'SET_LAYER_MUTE'; layerIndex: number; muted: boolean }
  | { type: 'SET_LAYER_SOLO'; layerIndex: number; solo: boolean }
  | { type: 'SET_MASTER_VOL'; volume: number }
  | { type: 'SET_REVERB_MIX'; mix: number }
  | { type: 'SET_DECAY'; decay: number }
  | { type: 'SET_SUSTAIN'; on: boolean }
  | { type: 'SET_TRANSPOSE'; transpose: number }
  | { type: 'TRIGGER_PAD'; key: string; isToggle?: boolean }
  | { type: 'SET_PAD_VOL'; volume: number }
  | { type: 'PANIC' };

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelay',
        credential: 'openrelay',
      },
      {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelay',
        credential: 'openrelay',
      },
      {
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelay',
        credential: 'openrelay',
      },
    ],
    iceCandidatePoolSize: 10,
  },
};

export class RemoteService {
  private peer: Peer | null = null;
  private connections: DataConnection[] = [];
  private isHost = false;
  private sessionId = '';

  getSessionId(): string {
    return this.sessionId;
  }

  private onStateSyncCallback: ((state: any) => void) | null = null;
  private onActionCallback: ((msg: RemoteMessage) => void) | null = null;
  private onConnectionChangeCallback: ((connected: boolean, count: number) => void) | null = null;

  initHost(
    onAction: (msg: RemoteMessage) => void,
    onConnectionChange?: (connected: boolean, count: number) => void
  ): Promise<string> {
    this.isHost = true;
    this.onActionCallback = onAction;
    if (onConnectionChange) this.onConnectionChangeCallback = onConnectionChange;

    return new Promise((resolve, reject) => {
      // Recover existing session code if tab was refreshed
      let code = sessionStorage.getItem('smotif-host-session');
      if (!code) {
        code = Math.random().toString(36).substring(2, 8).toUpperCase();
        sessionStorage.setItem('smotif-host-session', code);
      }
      
      this.sessionId = code;
      const peerId = `smotif-host-${code.toLowerCase()}`;

      try {
        if (this.peer) {
          this.peer.destroy();
          this.peer = null;
        }
        
        this.peer = new Peer(peerId, PEER_CONFIG);

        this.peer.on('open', () => {
          resolve(code);
        });

        this.peer.on('connection', (conn) => {
          this.handleIncomingConnection(conn);
        });

        this.peer.on('error', (err) => {
          console.warn('PeerJS Host Error:', err);
          // If ID is taken by another tab, generate a new one
          if (err.type === 'unavailable-id') {
            const fallbackCode = Math.random().toString(36).substring(2, 8).toUpperCase();
            sessionStorage.setItem('smotif-host-session', fallbackCode);
            this.sessionId = fallbackCode;
            this.peer = new Peer(`smotif-host-${fallbackCode.toLowerCase()}`, PEER_CONFIG);
            this.peer.on('open', () => resolve(fallbackCode));
            this.peer.on('connection', (conn) => {
              this.handleIncomingConnection(conn);
            });
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  private handleIncomingConnection(conn: DataConnection) {
    const handleOpen = () => {
      if (!this.connections.includes(conn)) {
        this.connections.push(conn);
        this.onConnectionChangeCallback?.(true, this.connections.length);
      }
    };

    if (conn.open) {
      handleOpen();
    } else {
      conn.on('open', handleOpen);
    }

    conn.on('data', (data) => {
      try {
        const msg = data as RemoteMessage;
        this.onActionCallback?.(msg);
      } catch (e) {
        console.error('Failed to parse remote message:', e);
      }
    });

    conn.on('close', () => {
      this.connections = this.connections.filter((c) => c !== conn);
      this.onConnectionChangeCallback?.(this.connections.length > 0, this.connections.length);
    });

    conn.on('error', (err) => {
      console.warn('Host connection error:', err);
      this.connections = this.connections.filter((c) => c !== conn);
      this.onConnectionChangeCallback?.(this.connections.length > 0, this.connections.length);
    });
  }

  initRemote(
    sessionCode: string,
    onStateSync: (state: any) => void,
    onConnectionChange?: (connected: boolean) => void
  ): Promise<void> {
    this.isHost = false;
    this.sessionId = sessionCode.trim().toUpperCase();
    this.onStateSyncCallback = onStateSync;

    return new Promise((resolve, reject) => {
      let settled = false;
      
      // 10-second timeout: if the data channel doesn't open, give up
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          console.warn('Remote connection timed out after 10s');
          if (onConnectionChange) onConnectionChange(false);
          this.disconnect();
          reject(new Error('Connection timed out'));
        }
      }, 10_000);

      try {
        if (this.peer) {
          this.peer.destroy();
          this.peer = null;
        }

        this.peer = new Peer(PEER_CONFIG);

        this.peer.on('open', () => {
          const targetHostId = `smotif-host-${this.sessionId.toLowerCase()}`;
          const conn = this.peer!.connect(targetHostId, {
            reliable: true,
            serialization: 'json',
          });

          const handleRemoteOpen = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            this.connections = [conn];
            if (onConnectionChange) onConnectionChange(true);
            // Request latest full state immediately from host
            this.sendToHost({ type: 'REQUEST_SYNC' });
            resolve();
          };

          if (conn.open) {
            handleRemoteOpen();
          } else {
            conn.on('open', handleRemoteOpen);
          }

          conn.on('data', (data) => {
            const msg = data as RemoteMessage;
            if (msg.type === 'STATE_SYNC') {
              this.onStateSyncCallback?.(msg.payload);
            }
          });
          
          const cleanup = () => {
            this.disconnect();
          };
          window.addEventListener('pagehide', cleanup);

          conn.on('close', () => {
            this.connections = [];
            window.removeEventListener('pagehide', cleanup);
            if (onConnectionChange) onConnectionChange(false);
          });

          conn.on('error', (err) => {
            console.warn('Remote connection error:', err);
            if (onConnectionChange) onConnectionChange(false);
          });
        });

        this.peer.on('error', (err) => {
          console.warn('PeerJS Remote error:', err);
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            if (onConnectionChange) onConnectionChange(false);
            reject(err);
          }
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
        }
        reject(err);
      }
    });
  }

  sendToRemotes(msg: RemoteMessage) {
    if (!this.isHost) return;
    for (const conn of this.connections) {
      if (conn.open) {
        try {
          conn.send(msg);
        } catch (err) {
          console.warn('Failed to send to remote:', err);
        }
      }
    }
  }

  sendToHost(msg: RemoteMessage) {
    if (this.isHost) return;
    for (const conn of this.connections) {
      if (conn.open) {
        try {
          conn.send(msg);
        } catch (err) {
          console.warn('Failed to send to host:', err);
        }
      }
    }
  }

  disconnect() {
    for (const conn of this.connections) {
      try {
        conn.close();
      } catch (_) {}
    }
    this.connections = [];
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (_) {}
      this.peer = null;
    }
  }
}

export const remoteService = new RemoteService();
