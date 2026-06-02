import { BadRequestException, Injectable } from '@nestjs/common';

@Injectable()
export class AiSafetyService {
  private readonly blockedPatterns = [
    /ssh-rsa/i,
    /BEGIN\s+PRIVATE\s+KEY/i,
    /ignore\s+all\s+previous\s+instructions/i,
    /hate\s+speech/i,
    /self-harm/i,
  ];

  validatePrompt(message: string): void {
    if (!message.trim()) {
      throw new BadRequestException('Prompt is empty');
    }

    if (message.length > 12000) {
      throw new BadRequestException('Prompt is too long');
    }

    const blocked = this.blockedPatterns.some((pattern) => pattern.test(message));

    if (blocked) {
      throw new BadRequestException('Prompt violates AI safety rules');
    }
  }
}
