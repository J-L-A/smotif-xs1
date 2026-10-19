import mqtt, { type MqttClient } from 'mqtt';

export type RemoteMessage =
  | { type: 'STATE_SYNC'; payload: any }
  | { type: 'REQUEST_SYNC' }
  | { type: 'JOIN' }
  | { type: 'PING' }
  | { type: 'PONG' }
  | { type: 'METER'; level: number }
  | { type: 'NOTE_ON'; note: number; velocity?: number }
  | { type: 'NOTE_OFF'; note: number }
  | { type: 'PITCH_BEND'; value: number }
  | { type: 'MOD_WHEEL'; value: number }
  | { type: 'SET_PATCH'; patchId: string }
  | { type: 'SET_LAYER_VOL'; layerIndex: number; volume: number }
  | { type: 'SET_LAYER_REVERB'; layerIndex: number; reverbSend: number }
  | { type: 'SET_LAYER_MUTE'; layerIndex: number; muted: boolean }
  | { type: 'SET_LAYER_SOLO'; layerIndex: number; solo: boolean }
  | { type: 'SET_MASTER_VOL'; volume: number }
  | { type: 'SET_REVERB_MIX'; mix: number }
  | { type: 'SET_DECAY'; decay: number }
  | { type: 'SET_PRESENCE'; presence: number }
  | { type: 'SET_MAXIMIZER'; maximizer: number }
  | { type: 'SET_HARMONIZER'; harmonizer: number }
  | { type: 'SET_SUSTAIN'; on: boolean }
  | { type: 'SET_TRANSPOSE'; transpose: number }
  | { type: 'TRIGGER_PAD'; key: string; isToggle?: boolean }
  | { type: 'SET_PAD_VOL'; volume: number }
  | { type: 'PANIC' };

const BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

export class RemoteService {
  private client: MqttClient | null = null;
  private isHost = false;
  private sessionId = '';
  private connectedRemotes = new Set<string>();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lastHostSeen = 0;
  private hostCheckInterval: ReturnType<typeof setInterval> | null = null;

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

    return new Promise((resolve) => {
      let code = sessionStorage.getItem('smotif-host-session');
      if (!code) {
        code = Math.random().toString(36).substring(2, 8).toUpperCase();
        sessionStorage.setItem('smotif-host-session', code);
      }
      this.sessionId = code;

      this.disconnect();

      const clientId = `smotif_host_${code.toLowerCase()}_${Math.random().toString(16).substring(2, 8)}`;
      const topicCmd = `smotif/v1/session/${code.toLowerCase()}/cmd`;
      const topicPresence = `smotif/v1/session/${code.toLowerCase()}/presence/client`;

      const connectBroker = (brokerIndex = 0) => {
        const brokerUrl = BROKER_URLS[brokerIndex % BROKER_URLS.length];
        console.log(`[SMOTIF Host] Connecting to MQTT broker: ${brokerUrl}`);

        const client = mqtt.connect(brokerUrl, {
          clientId,
          clean: true,
          connectTimeout: 6000,
          reconnectPeriod: 2000,
          keepalive: 30,
        });

        this.client = client;

        client.on('connect', () => {
          console.log(`[SMOTIF Host] Connected to broker for session ${code}`);
          client.subscribe([topicCmd, topicPresence], { qos: 0 }, (err) => {
            if (err) console.warn('[SMOTIF Host] Subscription error:', err);
            else resolve(code);
          });

          // Start Host Heartbeat
          if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
          this.heartbeatInterval = setInterval(() => {
            if (this.client?.connected) {
              const hostHeartbeatTopic = `smotif/v1/session/${code.toLowerCase()}/presence/host`;
              this.client.publish(hostHeartbeatTopic, JSON.stringify({ type: 'PONG', time: Date.now() }), { qos: 0 });
            }
          }, 3000);
        });

        client.on('message', (topic, payload) => {
          try {
            const data = JSON.parse(payload.toString());
            if (topic === topicPresence) {
              if (data.type === 'JOIN' || data.type === 'PING') {
                const remoteId = data.clientId || 'remote_client';
                this.connectedRemotes.add(remoteId);
                this.onConnectionChangeCallback?.(true, this.connectedRemotes.size);
                // Immediately respond to trigger state sync on client
                this.onActionCallback?.({ type: 'REQUEST_SYNC' });
              } else if (data.type === 'LEAVE') {
                const remoteId = data.clientId || 'remote_client';
                this.connectedRemotes.delete(remoteId);
                this.onConnectionChangeCallback?.(this.connectedRemotes.size > 0, this.connectedRemotes.size);
              }
            } else if (topic === topicCmd) {
              this.onActionCallback?.(data as RemoteMessage);
            }
          } catch (e) {
            console.error('[SMOTIF Host] Failed to parse incoming message:', e);
          }
        });

        client.on('error', (err) => {
          console.warn('[SMOTIF Host] MQTT broker error, switching broker...', err);
          client.end(true, () => {
            connectBroker(brokerIndex + 1);
          });
        });
      };

      connectBroker(0);
    });
  }

  initRemote(
    sessionCode: string,
    onStateSync: (state: any) => void,
    onConnectionChange?: (connected: boolean) => void
  ): Promise<void> {
    this.isHost = false;
    const code = sessionCode.trim().toUpperCase();
    this.sessionId = code;
    this.onStateSyncCallback = onStateSync;

    return new Promise((resolve) => {
      this.disconnect();

      const clientId = `smotif_client_${code.toLowerCase()}_${Math.random().toString(16).substring(2, 8)}`;
      const topicState = `smotif/v1/session/${code.toLowerCase()}/state`;
      const topicHostPresence = `smotif/v1/session/${code.toLowerCase()}/presence/host`;
      const topicClientPresence = `smotif/v1/session/${code.toLowerCase()}/presence/client`;

      const connectBroker = (brokerIndex = 0) => {
        const brokerUrl = BROKER_URLS[brokerIndex % BROKER_URLS.length];
        console.log(`[SMOTIF Remote] Connecting to MQTT broker: ${brokerUrl}`);

        const client = mqtt.connect(brokerUrl, {
          clientId,
          clean: true,
          connectTimeout: 6000,
          reconnectPeriod: 2000,
          keepalive: 30,
        });

        this.client = client;

        client.on('connect', () => {
          console.log(`[SMOTIF Remote] Connected to broker. Joining session ${code}...`);
          client.subscribe([topicState, topicHostPresence], { qos: 0 }, (err) => {
            if (err) {
              console.warn('[SMOTIF Remote] Subscription error:', err);
            } else {
              // Announce presence to Host
              client.publish(
                topicClientPresence,
                JSON.stringify({ type: 'JOIN', clientId }),
                { qos: 0 }
              );
              if (onConnectionChange) onConnectionChange(true);
              resolve();
            }
          });

          // Periodic ping to keep session alive and monitor host
          if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
          this.heartbeatInterval = setInterval(() => {
            if (this.client?.connected) {
              this.client.publish(
                topicClientPresence,
                JSON.stringify({ type: 'PING', clientId }),
                { qos: 0 }
              );
            }
          }, 3000);
        });

        client.on('message', (topic, payload) => {
          try {
            const data = JSON.parse(payload.toString());
            if (topic === topicState) {
              this.lastHostSeen = Date.now();
              if (onConnectionChange) onConnectionChange(true);
              if (data.type === 'STATE_SYNC') {
                this.onStateSyncCallback?.(data.payload);
              }
            } else if (topic === topicHostPresence) {
              this.lastHostSeen = Date.now();
              if (onConnectionChange) onConnectionChange(true);
            }
          } catch (e) {
            console.error('[SMOTIF Remote] Failed to parse message:', e);
          }
        });

        client.on('error', (err) => {
          console.warn('[SMOTIF Remote] MQTT broker error, switching broker...', err);
          if (onConnectionChange) onConnectionChange(false);
          client.end(true, () => {
            connectBroker(brokerIndex + 1);
          });
        });

        // Monitor host vitality
        if (this.hostCheckInterval) clearInterval(this.hostCheckInterval);
        this.hostCheckInterval = setInterval(() => {
          if (this.lastHostSeen > 0 && Date.now() - this.lastHostSeen > 9000) {
            // No host response for 9s
            if (onConnectionChange) onConnectionChange(false);
          }
        }, 3000);
      };

      connectBroker(0);
    });
  }

  sendToRemotes(msg: RemoteMessage) {
    if (!this.isHost || !this.client?.connected) return;
    const topicState = `smotif/v1/session/${this.sessionId.toLowerCase()}/state`;
    try {
      this.client.publish(topicState, JSON.stringify(msg), { qos: 0 });
    } catch (err) {
      console.warn('[SMOTIF Host] Failed to publish state:', err);
    }
  }

  sendToHost(msg: RemoteMessage) {
    if (this.isHost || !this.client?.connected) return;
    const topicCmd = `smotif/v1/session/${this.sessionId.toLowerCase()}/cmd`;
    try {
      this.client.publish(topicCmd, JSON.stringify(msg), { qos: 0 });
    } catch (err) {
      console.warn('[SMOTIF Remote] Failed to publish command:', err);
    }
  }

  disconnect() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.hostCheckInterval) {
      clearInterval(this.hostCheckInterval);
      this.hostCheckInterval = null;
    }
    if (this.client) {
      try {
        if (!this.isHost && this.sessionId) {
          const topicClientPresence = `smotif/v1/session/${this.sessionId.toLowerCase()}/presence/client`;
          this.client.publish(topicClientPresence, JSON.stringify({ type: 'LEAVE' }), { qos: 0 });
        }
        this.client.end(true);
      } catch (_) {}
      this.client = null;
    }
    this.connectedRemotes.clear();
  }
}

export const remoteService = new RemoteService();
