// End-to-end protection for the MQTT remote link.
//
// The remote runs over public MQTT brokers, where anyone can subscribe to `#` and
// see every topic and payload. So the session code must never appear on the wire:
//   - The topic id and the AES key are both derived from the code with PBKDF2
//     (slow on purpose, so a sniffed topic id can't be brute-forced back to the code).
//   - Every payload is AES-GCM encrypted + authenticated. Messages from anyone who
//     doesn't know the code fail to decrypt and are dropped.
//   - Each sender stamps a monotonically increasing counter; receivers drop
//     anything not newer than the last counter seen from that sender (anti-replay).

// No 0/O/1/I so codes are easy to read aloud and type. 32 symbols divide 256
// evenly, so `byte % 32` has no modulo bias.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SESSION_CODE_LENGTH = 8;

const PBKDF2_ITERATIONS = 150_000;
const PBKDF2_SALT = 'smotif-xs1/remote/v2';
const IV_BYTES = 12;

export function generateSessionCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SESSION_CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** Uppercases and strips spaces/dashes so "abcd-efgh" and "ABCDEFGH" match. */
export function normalizeSessionCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidSessionCode(code: string): boolean {
  if (code.length !== SESSION_CODE_LENGTH) return false;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return false;
  return true;
}

export interface SessionKeys {
  topicId: string;
  key: CryptoKey;
}

export async function deriveSessionKeys(code: string): Promise<SessionKeys> {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'Secure remote link needs a secure context (https:// or localhost). ' +
      'Open the app from its https address instead of a LAN http:// address.'
    );
  }
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(PBKDF2_SALT), iterations: PBKDF2_ITERATIONS },
    baseKey,
    384,
  ));
  // First 128 bits → public topic id. Last 256 bits → secret AES key.
  const topicId = Array.from(bits.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { topicId, key };
}

interface Envelope {
  s: string;   // sender id (random per connection)
  n: number;   // per-sender counter
  m: unknown;  // the actual message
}

export class SecureChannel {
  private readonly senderId = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  private counter = 0;
  private lastSeen = new Map<string, number>();
  // Promise chains keep encrypt/decrypt results in order (note on/off must not swap).
  private sendChain: Promise<unknown> = Promise.resolve();
  private recvChain: Promise<unknown> = Promise.resolve();

  private readonly key: CryptoKey;

  constructor(key: CryptoKey) {
    this.key = key;
  }

  /** Encrypts `msg` and hands the bytes to `publish`, preserving call order. */
  send(msg: unknown, publish: (bytes: Uint8Array) => void): void {
    const env: Envelope = { s: this.senderId, n: ++this.counter, m: msg };
    this.sendChain = this.sendChain
      .then(() => this.encrypt(env))
      .then(publish)
      .catch((err) => console.warn('[SMOTIF Remote] Encrypt failed:', err));
  }

  /** Decrypts `bytes` and calls `handle` with the message, preserving arrival order. Forged or replayed messages are dropped. */
  receive(bytes: Uint8Array, handle: (msg: any) => void): void {
    this.recvChain = this.recvChain
      .then(() => this.decrypt(bytes))
      .then((env) => {
        if (!env || env.s === this.senderId) return;
        const last = this.lastSeen.get(env.s) ?? 0;
        if (env.n <= last) return; // replay or duplicate
        this.lastSeen.set(env.s, env.n);
        handle(env.m);
      })
      .catch(() => { /* not ours / tampered: ignore silently */ });
  }

  /** Encrypts one message right away (outside the ordered queue), e.g. a final LEAVE. */
  async seal(msg: unknown): Promise<Uint8Array> {
    return this.encrypt({ s: this.senderId, n: ++this.counter, m: msg });
  }

  private async encrypt(env: Envelope): Promise<Uint8Array> {
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const plain = new TextEncoder().encode(JSON.stringify(env));
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, plain));
    const out = new Uint8Array(IV_BYTES + cipher.length);
    out.set(iv, 0);
    out.set(cipher, IV_BYTES);
    return out;
  }

  private async decrypt(bytes: Uint8Array): Promise<Envelope | null> {
    if (bytes.length <= IV_BYTES) return null;
    const iv = bytes.slice(0, IV_BYTES);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.key, bytes.slice(IV_BYTES));
    const env = JSON.parse(new TextDecoder().decode(plain));
    if (typeof env?.s !== 'string' || typeof env?.n !== 'number') return null;
    return env as Envelope;
  }
}
