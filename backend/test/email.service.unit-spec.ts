jest.mock('nodemailer', () => ({ __esModule: true, default: { createTransport: jest.fn() } }));

import nodemailer from 'nodemailer';
import { ServiceUnavailableException } from '@nestjs/common';
import { EmailService } from '../src/email/email.service';

describe('EmailService', () => {
  const transport = { verify: jest.fn(), sendMail: jest.fn() };
  const values: Record<string, unknown> = {};
  const config = { get: jest.fn((key: string) => values[key]) };

  function build(overrides: Record<string, unknown> = {}) {
    Object.assign(values, {
      'nodeEnv': 'development',
      'frontendUrl': 'http://localhost:8080/',
      'email.provider': 'smtp',
      'email.fromName': 'ORIGIN Marketplace',
      'email.fromEmail': 'sender@local.test',
      'email.smtp.host': 'sandbox.smtp.mailtrap.io',
      'email.smtp.port': 2525,
      'email.smtp.user': 'smtp-user',
      'email.smtp.password': 'smtp-password',
      ...overrides,
    });
    return new EmailService(config as never);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    transport.verify.mockResolvedValue(true);
    transport.sendMail.mockResolvedValue({ accepted: ['recipient@local.test'], rejected: [] });
    (nodemailer.createTransport as jest.Mock).mockReturnValue(transport);
  });

  it('verifies the configured SMTP transport and sends a reset link using FRONTEND_URL', async () => {
    const service = build();
    await service.onModuleInit();
    await service.sendPasswordReset('recipient@local.test', 'opaque-reset-token');

    expect(transport.verify).toHaveBeenCalledTimes(1);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: 'sandbox.smtp.mailtrap.io', port: 2525 }));
    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'recipient@local.test',
      html: expect.stringContaining('http://localhost:8080/reset-password?token=opaque-reset-token'),
    }));
  });

  it('does not resolve as sent when SMTP rejects the recipient', async () => {
    transport.sendMail.mockResolvedValueOnce({ accepted: [], rejected: ['recipient@local.test'] });

    await expect(build().sendDevelopmentTest('recipient@local.test')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('fails SMTP startup with a safe error if the connection cannot be verified', async () => {
    transport.verify.mockRejectedValueOnce(new Error('provider details must not escape'));

    await expect(build().onModuleInit()).rejects.toThrow('SMTP transport could not connect. Check the email provider configuration.');
  });

  it('blocks the test-email mechanism outside development', async () => {
    const service = build({ 'nodeEnv': 'production' });

    await expect(service.sendDevelopmentTest('recipient@local.test')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(transport.sendMail).not.toHaveBeenCalled();
  });
});
