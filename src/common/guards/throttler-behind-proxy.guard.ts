import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, any>): Promise<string> {
    if (typeof req.user?.sub === 'string' && req.user.sub) {
      return Promise.resolve(`user:${req.user.sub}`);
    }

    const forwardedForHeader = req.headers?.['x-forwarded-for'];
    const forwardedFor = Array.isArray(forwardedForHeader)
      ? forwardedForHeader[0]
      : forwardedForHeader;
    const forwardedIp =
      typeof forwardedFor === 'string'
        ? forwardedFor
            .split(',')
            .map((item: string) => item.trim())
            .find(Boolean)
        : undefined;
    const ip = forwardedIp ?? req.ips?.[0] ?? req.ip ?? req.socket?.remoteAddress ?? 'unknown';

    return Promise.resolve(`ip:${ip}`);
  }

  protected generateKey(context: ExecutionContext, tracker: string, name: string): string {
    const request = context.switchToHttp().getRequest();
    return `${name}:${tracker}:${request.method ?? 'GET'}:${request.route?.path ?? request.url}`;
  }
}
