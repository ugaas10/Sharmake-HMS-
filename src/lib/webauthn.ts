/**
 * webauthn.ts – WebAuthn / Passkeys helper for Sharmake HMS
 *
 * Uses the standard browser Web Authentication API (WebAuthn) to register
 * and authenticate users using device biometrics (fingerprint, face, PIN).
 *
 * Works on localhost and any HTTPS origin without any server-side component
 * for credential storage – credentials are stored in localStorage/Supabase.
 */

export interface StoredCredential {
  id: string;          // Base64url credential ID
  rawId: string;       // Base64url rawId
  userHandle: string;  // User's local ID
  publicKey?: string;  // Base64url encoded public key (for display)
  createdAt: string;
}

// ─── Encoding Helpers ───────────────────────────────────────────────────────

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  for (const byte of bytes) str += String.fromCharCode(byte);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function base64urlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

// ─── Support Check ──────────────────────────────────────────────────────────

export function isWebAuthnSupported(): boolean {
  return !!(
    window.PublicKeyCredential &&
    typeof window.PublicKeyCredential === 'function' &&
    navigator.credentials &&
    typeof navigator.credentials.create === 'function' &&
    typeof navigator.credentials.get === 'function'
  );
}

export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

// ─── Local Storage Helpers ──────────────────────────────────────────────────

const STORAGE_KEY = 'hms_webauthn_credentials';

export function getStoredCredentials(): StoredCredential[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveCredential(cred: StoredCredential): void {
  const existing = getStoredCredentials().filter(c => c.userHandle !== cred.userHandle);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([cred, ...existing]));
}

export function getCredentialForUser(userHandle: string): StoredCredential | null {
  return getStoredCredentials().find(c => c.userHandle === userHandle) || null;
}

export function removeCredentialForUser(userHandle: string): void {
  const remaining = getStoredCredentials().filter(c => c.userHandle !== userHandle);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
}

export function hasPasskeyRegistered(userHandle: string): boolean {
  return !!getCredentialForUser(userHandle);
}

// ─── Passkey Registration ───────────────────────────────────────────────────

export interface RegisterPasskeyOptions {
  userId: string;
  userName: string;
  userDisplayName: string;
  rpName?: string;
  rpId?: string;
}

export async function registerPasskey(options: RegisterPasskeyOptions): Promise<StoredCredential> {
  if (!isWebAuthnSupported()) {
    throw new Error('WebAuthn is not supported in this browser.');
  }

  const rpName = options.rpName || (import.meta.env.VITE_WEBAUTHN_RP_NAME as string) || 'Sharmake HMS';
  const rpId   = options.rpId   || (import.meta.env.VITE_WEBAUTHN_RP_ID as string)   || window.location.hostname;

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const userIdBytes = new TextEncoder().encode(options.userId);

  const publicKeyOptions: PublicKeyCredentialCreationOptions = {
    rp: { name: rpName, id: rpId },
    user: {
      id: userIdBytes,
      name: options.userName,
      displayName: options.userDisplayName,
    },
    challenge,
    pubKeyCredParams: [
      { type: 'public-key', alg: -7  },
      { type: 'public-key', alg: -257 },
    ],
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'preferred',
      userVerification: 'required',
    },
    timeout: 60000,
    attestation: 'none',
  };

  const credential = await navigator.credentials.create({
    publicKey: publicKeyOptions,
  }) as PublicKeyCredential | null;

  if (!credential) throw new Error('Passkey registration was cancelled or failed.');

  const response = credential.response as AuthenticatorAttestationResponse;
  const credId = bufferToBase64url(credential.rawId);

  const stored: StoredCredential = {
    id: credential.id,
    rawId: credId,
    userHandle: options.userId,
    publicKey: response.getPublicKey
      ? bufferToBase64url(response.getPublicKey() || new ArrayBuffer(0))
      : undefined,
    createdAt: new Date().toISOString(),
  };

  saveCredential(stored);
  return stored;
}

// ─── Passkey Authentication ─────────────────────────────────────────────────

export interface AuthenticatePasskeyOptions {
  userHandle: string;
  rpId?: string;
}

export async function authenticatePasskey(options: AuthenticatePasskeyOptions): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    throw new Error('WebAuthn is not supported in this browser.');
  }

  const stored = getCredentialForUser(options.userHandle);
  if (!stored) {
    throw new Error('No passkey registered for this account. Please register one first.');
  }

  const rpId = options.rpId || (import.meta.env.VITE_WEBAUTHN_RP_ID as string) || window.location.hostname;

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const publicKeyOptions: PublicKeyCredentialRequestOptions = {
    challenge,
    rpId,
    allowCredentials: [
      {
        type: 'public-key',
        id: base64urlToBuffer(stored.rawId),
        transports: ['internal'],
      },
    ],
    userVerification: 'required',
    timeout: 60000,
  };

  const assertion = await navigator.credentials.get({
    publicKey: publicKeyOptions,
  }) as PublicKeyCredential | null;

  if (!assertion) throw new Error('Passkey authentication was cancelled.');

  // Successful assertion from the platform authenticator proves identity.
  return true;
}
