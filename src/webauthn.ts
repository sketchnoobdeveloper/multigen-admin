// Thin wrappers around @simplewebauthn/browser that convert library errors
// into short, honest user-facing messages.

import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser';

export class PasskeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PasskeyError';
  }
}

function describePasskeyError(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    const name = String((error as { name?: unknown }).name ?? '');
    if (name === 'NotAllowedError' || name === 'AbortError') {
      return 'Passkey prompt was cancelled or timed out. Try again.';
    }
    if (name === 'InvalidStateError') {
      return 'This passkey is already registered on this device.';
    }
    if (name === 'SecurityError') {
      return 'Passkey origin verification failed for this site.';
    }
    if (name === 'NotSupportedError') {
      return 'This browser or device does not support the requested passkey options.';
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Passkey verification failed.';
}

export async function performRegistration(
  options: PublicKeyCredentialCreationOptionsJSON,
): Promise<RegistrationResponseJSON> {
  try {
    return await startRegistration({ optionsJSON: options });
  } catch (error) {
    throw new PasskeyError(describePasskeyError(error));
  }
}

export async function performAuthentication(
  options: PublicKeyCredentialRequestOptionsJSON,
): Promise<AuthenticationResponseJSON> {
  try {
    return await startAuthentication({ optionsJSON: options });
  } catch (error) {
    throw new PasskeyError(describePasskeyError(error));
  }
}

export function supportsPasskeys(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof window.PublicKeyCredential !== 'undefined'
  );
}
