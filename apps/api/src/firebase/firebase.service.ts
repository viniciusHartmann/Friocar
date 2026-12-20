import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { Auth, getAuth } from 'firebase-admin/auth';
import { Env, firebasePrivateKey } from '../config/env';

@Injectable()
export class FirebaseService {
  private readonly app: App;
  readonly auth: Auth;

  constructor(config: ConfigService<Env, true>) {
    this.app =
      getApps()[0] ??
      initializeApp({
        credential: cert({
          projectId: config.get('FIREBASE_PROJECT_ID', { infer: true }),
          clientEmail: config.get('FIREBASE_CLIENT_EMAIL', { infer: true }),
          privateKey: firebasePrivateKey(config.get('FIREBASE_PRIVATE_KEY', { infer: true })),
        }),
      });
    this.auth = getAuth(this.app);
  }
}
