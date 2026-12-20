import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const app = getApps().length
  ? getApp()
  : initializeApp({
      // O fallback só evita erro no build/prerender quando o .env ainda não foi preenchido.
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'missing-api-key',
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    });

export const auth = getAuth(app);
