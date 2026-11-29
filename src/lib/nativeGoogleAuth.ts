import { Capacitor, registerPlugin } from '@capacitor/core';
import firebaseConfig from '../../firebase-applet-config.json';

export interface NativeGoogleSignInResult {
  idToken: string;
  email?: string;
  displayName?: string;
  photoUrl?: string;
}

interface NativeGoogleAuthPlugin {
  signIn(options: { webClientId: string }): Promise<NativeGoogleSignInResult>;
  signOut(): Promise<void>;
}

const NativeGoogleAuth = registerPlugin<NativeGoogleAuthPlugin>('NativeGoogleAuth');

export function isNativeAndroidPlatform(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativeGoogleAuthAvailable(): boolean {
  return isNativeAndroidPlatform() && Capacitor.isPluginAvailable('NativeGoogleAuth');
}

export function isAndroidWebViewEnvironment(): boolean {
  if (isNativeAndroidPlatform()) return true;
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android/i.test(ua) && (/; wv\)/i.test(ua) || /Version\/\d+\.\d+/i.test(ua));
}

export async function signInWithNativeGoogle(): Promise<NativeGoogleSignInResult> {
  if (!isNativeGoogleAuthAvailable()) {
    const err = new Error(
      'مكوّن تسجيل الدخول الأصلي بحساب Google غير متوفر في هذه النسخة من تطبيق Android. يرجى تثبيت نسخة APK محدثة تتضمن NativeGoogleAuthPlugin.'
    ) as Error & { code?: string };
    err.code = 'auth/native-plugin-unavailable';
    throw err;
  }
  const webClientId = firebaseConfig.oAuthClientId;
  if (!webClientId) {
    const err = new Error('معرّف Web Client ID غير متوفر في إعدادات Firebase.') as Error & {
      code?: string;
    };
    err.code = 'auth/missing-oauth-client-id';
    throw err;
  }
  return NativeGoogleAuth.signIn({ webClientId });
}

export async function signOutNativeGoogle(): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await NativeGoogleAuth.signOut();
  } catch {
    // Non-blocking native sign-out cleanup
  }
}
