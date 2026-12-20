import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { CreatedUserResponse, StaffUser } from '@friocar/shared';
import { FirebaseService } from '../firebase/firebase.service';

// Sem caracteres ambíguos (0/O, 1/l/I) para facilitar ditar/digitar a senha.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

function generateTempPassword(length = 12): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly firebase: FirebaseService) {}

  async list(): Promise<StaffUser[]> {
    const res = await this.firebase.auth.listUsers(1000);
    return res.users
      .filter((u) => u.customClaims?.staff === true && u.email)
      .map((u) => ({
        uid: u.uid,
        email: u.email as string,
        disabled: u.disabled,
        mustChangePassword: u.customClaims?.mustChangePassword === true,
        createdAt: u.metadata.creationTime ?? null,
        lastSignInAt: u.metadata.lastSignInTime ?? null,
      }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  /** Cria o usuário com senha temporária; ela é devolvida uma única vez e nunca é logada. */
  async create(email: string): Promise<CreatedUserResponse> {
    const tempPassword = generateTempPassword();
    try {
      const user = await this.firebase.auth.createUser({
        email,
        password: tempPassword,
        emailVerified: false,
      });
      await this.firebase.auth.setCustomUserClaims(user.uid, {
        staff: true,
        mustChangePassword: true,
      });
      return { uid: user.uid, email, tempPassword };
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'auth/email-already-exists') {
        throw new ConflictException('Já existe um usuário com este e-mail');
      }
      this.logger.error(`Falha ao criar usuário (${code ?? 'erro desconhecido'})`);
      throw new InternalServerErrorException('Não foi possível criar o usuário');
    }
  }

  /** Chamado após o usuário trocar a senha temporária pelo Firebase no navegador. */
  async markPasswordChanged(uid: string): Promise<void> {
    await this.firebase.auth.setCustomUserClaims(uid, { staff: true, mustChangePassword: false });
  }

  async remove(uid: string, callerUid: string): Promise<void> {
    if (uid === callerUid) throw new BadRequestException('Você não pode remover o próprio usuário');
    const user = await this.firebase.auth.getUser(uid).catch(() => null);
    if (!user || user.customClaims?.staff !== true) throw new NotFoundException('Usuário não encontrado');
    await this.firebase.auth.deleteUser(uid);
  }
}
