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

export interface GoogleAuthEnvironmentInfo {
  isNativePlatform: boolean;
  platform: string;
  isNativeAndroid: boolean;
  isPluginAvailable: boolean;
  isAndroidWebView: boolean;
  hasWebClientId: boolean;
  origin: string;
}

export function getGoogleAuthEnvironmentInfo(): GoogleAuthEnvironmentInfo {
  const isNativePlatform = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();
  const isNativeAndroid = isNativePlatform && platform === 'android';
  const isPluginAvailable = isNativeAndroid && Capacitor.isPluginAvailable('NativeGoogleAuth');
  const isAndroidWebView = isAndroidWebViewEnvironment();
  const hasWebClientId = Boolean(firebaseConfig.oAuthClientId && firebaseConfig.oAuthClientId.trim());
  const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';

  return {
    isNativePlatform,
    platform,
    isNativeAndroid,
    isPluginAvailable,
    isAndroidWebView,
    hasWebClientId,
    origin,
  };
}

export async function signInWithNativeGoogle(): Promise<NativeGoogleSignInResult> {
  if (!isNativeGoogleAuthAvailable()) {
    const err = new Error(
      'مكوّن تسجيل الدخول الأصلي بحساب Google غير متوفر في هذه النسخة من تطبيق Android. يرجى تثبيت نسخة APK محدثة تتضمن NativeGoogleAuthPlugin.'
    ) as Error & { code?: string };
    err.code = 'auth/native-plugin-unavailable';
    throw err;
  }

  const webClientId = (firebaseConfig.oAuthClientId || '').trim();
  if (!webClientId) {
    const err = new Error('معرّف Web Client ID غير متوفر في إعدادات Firebase.') as Error & {
      code?: string;
    };
    err.code = 'auth/missing-oauth-client-id';
    throw err;
  }

  console.info('[NativeGoogleAuth] Invoking native signIn', {
    platform: Capacitor.getPlatform(),
    webClientIdPrefix: webClientId.slice(0, 16) + '...',
  });

  const result = await NativeGoogleAuth.signIn({ webClientId });
  const rawToken = typeof result?.idToken === 'string' ? result.idToken.trim() : '';
  const jwtParts = rawToken ? rawToken.split('.') : [];

  if (!rawToken || jwtParts.length !== 3) {
    console.error('[NativeGoogleAuth] Invalid or empty Google ID Token received from native plugin', {
      hasResult: Boolean(result),
      resultKeys: result ? Object.keys(result) : [],
      tokenLength: rawToken.length,
      jwtSegments: jwtParts.length,
      email: result?.email || null,
    });
    const err = new Error(
      'لم يُرجع مكوّن Google رمز تعريف (idToken) صالحاً. تحقق من إعدادات Web Client ID وبصمة SHA-1 في Firebase Console.'
    ) as Error & { code?: string };
    err.code = 'auth/missing-id-token';
    throw err;
  }

  console.info('[NativeGoogleAuth] Valid Google ID Token received', {
    tokenLength: rawToken.length,
    jwtSegments: jwtParts.length,
    email: result.email || null,
  });

  return {
    ...result,
    idToken: rawToken,
  };
}

export async function signOutNativeGoogle(): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await NativeGoogleAuth.signOut();
  } catch (err) {
    console.warn('[NativeGoogleAuth] Non-blocking native signOut error:', err);
  }
}
