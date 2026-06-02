import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return {
      name: 'InkluSteam.uz API',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
