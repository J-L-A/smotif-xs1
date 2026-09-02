import { Peer, type DataConnection } from 'peerjs';

export type RemoteMessage =
  | { type: 'STATE_SYNC'; payload: any }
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
      // Generate clean 6-character stage session code
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      this.sessionId = code;
      const peerId = `smotif-host-${code.toLowerCase()}`;

      try {
        this.peer = new Peer(peerId, {
          debug: 0,
        });

        this.peer.on('open', () => {
          resolve(code);
        });

        this.peer.on('connection', (conn) => {
          this.handleIncomingConnection(conn);
        });

        this.peer.on('error', (err) => {
          console.warn('PeerJS Host Error:', err);
          // If ID is taken, fallback to random
          if (err.type === 'unavailable-id') {
            const fallbackCode = Math.random().toString(36).substring(2, 8).toUpperCase();
            this.sessionId = fallbackCode;
            this.peer = new Peer(`smotif-host-${fallbackCode.toLowerCase()}`);
            this.peer.on('open', () => resolve(fallbackCode));
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  private handleIncomingConnection(conn: DataConnection) {
    this.connections.push(conn);
    this.onConnectionChangeCallback?.(true, this.connections.length);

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

    conn.on('error', () => {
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
    this.sessionId = sessionCode;
    this.onStateSyncCallback = onStateSync;

    return new Promise((resolve, reject) => {
      try {
        this.peer = new Peer({ debug: 0 });

        this.peer.on('open', () => {
          const targetHostId = `smotif-host-${sessionCode.toLowerCase()}`;
          const conn = this.peer!.connect(targetHostId, {
            reliable: true,
          });

          conn.on('open', () => {
            this.connections = [conn];
            if (onConnectionChange) onConnectionChange(true);
            resolve();
          });

          conn.on('data', (data) => {
            const msg = data as RemoteMessage;
            if (msg.type === 'STATE_SYNC') {
              this.onStateSyncCallback?.(msg.payload);
            }
          });

          conn.on('close', () => {
            this.connections = [];
            if (onConnectionChange) onConnectionChange(false);
          });

          conn.on('error', (err) => {
            console.warn('Remote connection error:', err);
            if (onConnectionChange) onConnectionChange(false);
          });
        });

        this.peer.on('error', (err) => {
          reject(err);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  sendToRemotes(msg: RemoteMessage) {
    if (!this.isHost) return;
    for (const conn of this.connections) {
      if (conn.open) {
        conn.send(msg);
      }
    }
  }

  sendToHost(msg: RemoteMessage) {
    if (this.isHost) return;
    for (const conn of this.connections) {
      if (conn.open) {
        conn.send(msg);
      }
    }
  }

  disconnect() {
    for (const conn of this.connections) {
      conn.close();
    }
    this.connections = [];
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }
}

export const remoteService = new RemoteService();
