import type { MqttClient } from 'mqtt';
import {
  SecureChannel,
  deriveSessionKeys,
  generateSessionCode,
  isValidSessionCode,
  normalizeSessionCode,
} from './remoteCrypto';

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

const HOST_SESSION_KEY = 'smotif-host-session';

type Role = 'host' | 'remote';

export class RemoteService {
  private client: MqttClient | null = null;
  private channel: SecureChannel | null = null;
  private isHost = false;
  private sessionId = '';
  private topicBase = '';
  private connectedRemotes = new Set<string>();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lastHostSeen = 0;
  private remoteClientId = '';
  private hostCheckInterval: ReturnType<typeof setInterval> | null = null;
  // Bumped on every (re)connect so callbacks from an older connection are ignored.
  private generation = 0;

  getSessionId(): string {
    return this.sessionId;
  }

  private onStateSyncCallback: ((state: any) => void) | null = null;
  private onActionCallback: ((msg: RemoteMessage) => void) | null = null;
  private onConnectionChangeCallback: ((connected: boolean, count: number) => void) | null = null;

  private topic(suffix: 'cmd' | 'state' | 'presence/host' | 'presence/client'): string {
    return `${this.topicBase}/${suffix}`;
  }

  private publish(suffix: Parameters<RemoteService['topic']>[0], msg: unknown) {
    const client = this.client;
    const channel = this.channel;
    if (!client?.connected || !channel) return;
    const topic = this.topic(suffix);
    channel.send(msg, (bytes) => {
      if (client.connected) client.publish(topic, bytes as any, { qos: 0 });
    });
  }

  /** Disconnects, derives keys for `code`, and connects with automatic broker failover. */
  private async connect(
    role: Role,
    code: string,
    onConnect: (client: MqttClient) => void,
    onMessage: (suffix: string, msg: any) => void,
    onError?: () => void,
  ): Promise<void> {
    this.disconnect();
    const gen = ++this.generation;
    this.isHost = role === 'host';
    this.sessionId = code;

    // mqtt.js is ~350 KB: load it only when the remote link actually connects,
    // so it never delays the first paint or the first note.
    const [{ topicId, key }, { default: mqtt }] = await Promise.all([
      deriveSessionKeys(code),
      import('mqtt'),
    ]);
    if (gen !== this.generation) return; // superseded while deriving
    this.topicBase = `smotif/v2/s/${topicId}`;
    this.channel = new SecureChannel(key);

    const clientId = `smotif_${role}_${Math.random().toString(16).substring(2, 10)}`;
    const prefix = this.topicBase + '/';

    const connectBroker = (brokerIndex: number) => {
      if (gen !== this.generation) return;
      const brokerUrl = BROKER_URLS[brokerIndex % BROKER_URLS.length];
      console.log(`[SMOTIF ${role}] Connecting to MQTT broker: ${brokerUrl}`);

      const client = mqtt.connect(brokerUrl, {
        clientId,
        clean: true,
        connectTimeout: 6000,
        reconnectPeriod: 2000,
        keepalive: 30,
      });
      this.client = client;

      client.on('connect', () => {
        if (gen !== this.generation) return;
        onConnect(client);
      });

      client.on('message', (topic, payload) => {
        if (gen !== this.generation || !topic.startsWith(prefix)) return;
        const suffix = topic.slice(prefix.length);
        this.channel?.receive(payload as Uint8Array, (msg) => {
          if (gen === this.generation) onMessage(suffix, msg);
        });
      });

      client.on('error', (err) => {
        console.warn(`[SMOTIF ${role}] MQTT broker error, switching broker...`, err);
        onError?.();
        client.end(true, () => connectBroker(brokerIndex + 1));
      });
    };

    connectBroker(0);
  }

  initHost(
    onAction: (msg: RemoteMessage) => void,
    onConnectionChange?: (connected: boolean, count: number) => void
  ): Promise<string> {
    this.onActionCallback = onAction;
    if (onConnectionChange) this.onConnectionChangeCallback = onConnectionChange;

    let code = sessionStorage.getItem(HOST_SESSION_KEY) || '';
    if (!isValidSessionCode(code)) {
      code = generateSessionCode();
      sessionStorage.setItem(HOST_SESSION_KEY, code);
    }
    const sessionCode = code;

    return new Promise((resolve, reject) => {
      this.connect(
        'host',
        sessionCode,
        (client) => {
          client.subscribe([this.topic('cmd'), this.topic('presence/client')], { qos: 0 }, (err) => {
            if (err) console.warn('[SMOTIF Host] Subscription error:', err);
            else resolve(sessionCode);
          });

          if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
          this.heartbeatInterval = setInterval(() => {
            this.publish('presence/host', { type: 'PONG', time: Date.now() });
          }, 3000);
        },
        (suffix, data) => {
          if (suffix === 'presence/client') {
            const remoteId = data?.clientId || 'remote_client';
            if (data?.type === 'JOIN' || data?.type === 'PING') {
              this.connectedRemotes.add(remoteId);
              this.onConnectionChangeCallback?.(true, this.connectedRemotes.size);
              // Respond so the remote gets a state sync right away
              this.onActionCallback?.({ type: 'REQUEST_SYNC' });
            } else if (data?.type === 'LEAVE') {
              this.connectedRemotes.delete(remoteId);
              this.onConnectionChangeCallback?.(this.connectedRemotes.size > 0, this.connectedRemotes.size);
            }
          } else if (suffix === 'cmd') {
            this.onActionCallback?.(data as RemoteMessage);
          }
        },
      ).catch(reject);
    });
  }

  initRemote(
    sessionCode: string,
    onStateSync: (state: any) => void,
    onConnectionChange?: (connected: boolean) => void
  ): Promise<void> {
    const code = normalizeSessionCode(sessionCode);
    this.onStateSyncCallback = onStateSync;
    const clientId = `remote_${Math.random().toString(16).substring(2, 10)}`;
    this.remoteClientId = clientId;

    return new Promise((resolve, reject) => {
      this.connect(
        'remote',
        code,
        (client) => {
          client.subscribe([this.topic('state'), this.topic('presence/host')], { qos: 0 }, (err) => {
            if (err) {
              console.warn('[SMOTIF Remote] Subscription error:', err);
              return;
            }
            this.publish('presence/client', { type: 'JOIN', clientId });
            onConnectionChange?.(true);
            resolve();
          });

          if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
          this.heartbeatInterval = setInterval(() => {
            this.publish('presence/client', { type: 'PING', clientId });
          }, 3000);

          if (this.hostCheckInterval) clearInterval(this.hostCheckInterval);
          this.hostCheckInterval = setInterval(() => {
            if (this.lastHostSeen > 0 && Date.now() - this.lastHostSeen > 9000) {
              onConnectionChange?.(false); // no host response for 9s
            }
          }, 3000);
        },
        (suffix, data) => {
          if (suffix !== 'state' && suffix !== 'presence/host') return;
          this.lastHostSeen = Date.now();
          onConnectionChange?.(true);
          if (suffix === 'state' && data?.type === 'STATE_SYNC') {
            this.onStateSyncCallback?.(data.payload);
          }
        },
        () => onConnectionChange?.(false),
      ).catch(reject);
    });
  }

  /** Forgets the stored host code so the next initHost() generates a fresh one. */
  resetHostSession() {
    sessionStorage.removeItem(HOST_SESSION_KEY);
  }

  sendToRemotes(msg: RemoteMessage) {
    if (!this.isHost) return;
    this.publish('state', msg);
  }

  sendToHost(msg: RemoteMessage) {
    if (this.isHost) return;
    this.publish('cmd', msg);
  }

  disconnect() {
    this.generation++;
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.hostCheckInterval) {
      clearInterval(this.hostCheckInterval);
      this.hostCheckInterval = null;
    }
    const client = this.client;
    const channel = this.channel;
    this.client = null;
    this.channel = null;
    if (client) {
      if (!this.isHost && channel && client.connected) {
        // Best-effort LEAVE so the host's remote count drops immediately.
        const topic = `${this.topicBase}/presence/client`;
        channel.seal({ type: 'LEAVE', clientId: this.remoteClientId })
          .then((bytes) => client.publish(topic, bytes as any, { qos: 0 }, () => client.end(true)))
          .catch(() => client.end(true));
      } else {
        try { client.end(true); } catch { /* already closed */ }
      }
    }
    this.connectedRemotes.clear();
  }
}

export const remoteService = new RemoteService();
