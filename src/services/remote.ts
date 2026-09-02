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
  pingInterval: 5000,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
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
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private isDestroyed = false;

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
    this.isDestroyed = false;
    this.onActionCallback = onAction;
    if (onConnectionChange) this.onConnectionChangeCallback = onConnectionChange;

    return new Promise((resolve, reject) => {
      let code = sessionStorage.getItem('smotif-host-session');
      if (!code) {
        code = Math.random().toString(36).substring(2, 8).toUpperCase();
        sessionStorage.setItem('smotif-host-session', code);
      }
      
      this.sessionId = code;
      const peerId = `smotif-host-${code.toLowerCase()}`;

      try {
        if (this.peer) {
          try { this.peer.destroy(); } catch (_) {}
          this.peer = null;
        }
        
        this.peer = new Peer(peerId, PEER_CONFIG);

        this.peer.on('open', (id) => {
          console.log('[SMOTIF Host] Registered ID:', id);
          resolve(code);
        });

        this.peer.on('connection', (conn) => {
          console.log('[SMOTIF Host] Incoming tablet connection received');
          this.handleIncomingConnection(conn);
        });

        this.peer.on('disconnected', () => {
          console.log('[SMOTIF Host] Disconnected from signaling server, reconnecting...');
          if (!this.isDestroyed && this.peer && !this.peer.destroyed) {
            try { this.peer.reconnect(); } catch (_) {}
          }
        });

        this.peer.on('error', (err: any) => {
          console.warn('[SMOTIF Host] Peer error:', err);
          if (err.type === 'unavailable-id') {
            const fallbackCode = Math.random().toString(36).substring(2, 8).toUpperCase();
            sessionStorage.setItem('smotif-host-session', fallbackCode);
            this.sessionId = fallbackCode;
            this.peer = new Peer(`smotif-host-${fallbackCode.toLowerCase()}`, PEER_CONFIG);
            this.peer.on('open', () => resolve(fallbackCode));
            this.peer.on('connection', (conn) => this.handleIncomingConnection(conn));
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  private handleIncomingConnection(conn: DataConnection) {
    const handleOpen = () => {
      console.log('[SMOTIF Host] Data channel OPEN with remote tablet');
      if (!this.connections.includes(conn)) {
        this.connections.push(conn);
      }
      this.onConnectionChangeCallback?.(true, this.connections.length);
    };

    if (conn.open) {
      handleOpen();
    } else {
      conn.on('open', handleOpen);
    }

    conn.on('data', (data) => {
      try {
        const msg = typeof data === 'string' ? JSON.parse(data) : (data as RemoteMessage);
        this.onActionCallback?.(msg);
      } catch (e) {
        console.error('Failed to parse remote message:', e);
      }
    });

    conn.on('close', () => {
      console.log('[SMOTIF Host] Tablet data channel closed');
      this.connections = this.connections.filter((c) => c !== conn);
      this.onConnectionChangeCallback?.(this.connections.length > 0, this.connections.length);
    });

    conn.on('error', (err) => {
      console.warn('[SMOTIF Host] Tablet connection error:', err);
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
    this.isDestroyed = false;
    this.sessionId = sessionCode.trim().toUpperCase();
    this.onStateSyncCallback = onStateSync;

    return new Promise((resolve) => {
      const connectToHost = () => {
        if (this.isDestroyed) return;

        if (this.peer) {
          try { this.peer.destroy(); } catch (_) {}
          this.peer = null;
        }

        this.peer = new Peer(PEER_CONFIG);

        this.peer.on('open', (myId) => {
          console.log('[SMOTIF Remote] Client Peer opened with ID:', myId);
          const targetHostId = `smotif-host-${this.sessionId.toLowerCase()}`;
          console.log('[SMOTIF Remote] Connecting to host:', targetHostId);

          const conn = this.peer!.connect(targetHostId, {
            reliable: true,
            serialization: 'json',
          });

          const handleRemoteOpen = () => {
            console.log('[SMOTIF Remote] Connection established to host!');
            if (this.retryTimer) {
              clearTimeout(this.retryTimer);
              this.retryTimer = null;
            }
            this.connections = [conn];
            if (onConnectionChange) onConnectionChange(true);
            this.sendToHost({ type: 'REQUEST_SYNC' });
            resolve();
          };

          if (conn.open) {
            handleRemoteOpen();
          } else {
            conn.on('open', handleRemoteOpen);
          }

          conn.on('data', (data) => {
            try {
              const msg = typeof data === 'string' ? JSON.parse(data) : (data as RemoteMessage);
              if (msg.type === 'STATE_SYNC') {
                this.onStateSyncCallback?.(msg.payload);
              }
            } catch (e) {
              console.error('Failed to parse state sync:', e);
            }
          });

          conn.on('close', () => {
            console.warn('[SMOTIF Remote] Connection closed by host, retrying in 3s...');
            this.connections = [];
            if (onConnectionChange) onConnectionChange(false);
            if (!this.isDestroyed) {
              this.retryTimer = setTimeout(connectToHost, 3000);
            }
          });

          conn.on('error', (err) => {
            console.warn('[SMOTIF Remote] Connection error, retrying in 3s...', err);
            if (onConnectionChange) onConnectionChange(false);
            if (!this.isDestroyed) {
              this.retryTimer = setTimeout(connectToHost, 3000);
            }
          });
        });

        this.peer.on('error', (err: any) => {
          console.warn('[SMOTIF Remote] Peer error:', err);
          if (onConnectionChange) onConnectionChange(false);
          // If host peer is not found yet, retry in 3 seconds
          if (!this.isDestroyed) {
            this.retryTimer = setTimeout(connectToHost, 3000);
          }
        });
      };

      const cleanup = () => {
        this.disconnect();
      };
      window.addEventListener('pagehide', cleanup);

      connectToHost();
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
    this.isDestroyed = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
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
