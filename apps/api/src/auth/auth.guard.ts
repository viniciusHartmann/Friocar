import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FirebaseService } from '../firebase/firebase.service';
import { ALLOW_PASSWORD_CHANGE, IS_PUBLIC } from './auth.decorators';

/**
 * Guard global: exige ID token Firebase válido (não revogado, usuário ativo)
 * com a claim `staff: true`. Quem criou conta por fora (auto-cadastro) tem token
 * válido, mas sem a claim — e é barrado aqui.
 */
@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly firebase: FirebaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Token ausente');

    let decoded;
    try {
      decoded = await this.firebase.auth.verifyIdToken(header.slice(7), true);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }

    if (decoded.staff !== true || !decoded.email) {
      throw new ForbiddenException('Usuário sem permissão de acesso');
    }

    const allowedWhileTemp = this.reflector.getAllAndOverride<boolean>(
      ALLOW_PASSWORD_CHANGE,
      targets,
    );
    if (decoded.mustChangePassword === true && !allowedWhileTemp) {
      throw new ForbiddenException('Troque a senha temporária antes de continuar');
    }

    req.user = { uid: decoded.uid, email: decoded.email };
    return true;
  }
}
