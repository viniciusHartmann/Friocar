/**
 * Dá acesso (claim staff) a um usuário já criado no Firebase Console.
 * Uso:  npm run bootstrap:admin -- email@dominio.com
 * Lê as credenciais de apps/api/.env
 */
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

async function main() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // sem .env: usa variáveis já presentes no ambiente
  }
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error('Informe o e-mail: npm run bootstrap:admin -- email@dominio.com');
    process.exit(1);
  }
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    console.error('Defina FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL e FIREBASE_PRIVATE_KEY no .env');
    process.exit(1);
  }
  initializeApp({
    credential: cert({
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, { staff: true, mustChangePassword: false });
  console.log(`OK: ${email} agora tem acesso ao Friocar.`);
}

main().catch((e) => {
  console.error('Falha:', e.message ?? e);
  process.exit(1);
});
