import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { Resend } from 'resend';
import { AppConfig } from '../config/configuration';

type EmailProvider = 'smtp' | 'resend' | 'disabled';
type EmailMessage = { to: string; subject: string; text: string; html: string };

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private readonly provider: EmailProvider;
  private readonly fromName: string;
  private readonly fromEmail: string;
  private readonly frontendUrl: string;
  private readonly smtp?: Transporter;
  private readonly resend?: Resend;

  constructor(private readonly config: ConfigService<AppConfig>) {
    const nodeEnv = this.config.get('nodeEnv', { infer: true }) ?? process.env.NODE_ENV ?? 'development';
    const configuredProvider = this.config.get('email.provider', { infer: true });
    const hasLegacyResend = Boolean(this.config.get('email.resendApiKey', { infer: true }));
    this.provider = configuredProvider ?? (nodeEnv === 'test' ? 'disabled' : nodeEnv === 'production' || hasLegacyResend ? 'resend' : 'smtp');
    this.frontendUrl = (this.config.get('frontendUrl', { infer: true }) ?? '').replace(/\/$/, '');
    this.fromName = this.config.get('email.fromName', { infer: true }) ?? '';
    this.fromEmail = this.config.get('email.fromEmail', { infer: true }) ?? '';

    if (this.provider === 'disabled') return;
    if (!this.fromName || !this.fromEmail || !this.frontendUrl) {
      throw new Error('Email delivery requires MAIL_FROM_NAME, MAIL_FROM_EMAIL, and FRONTEND_URL.');
    }
    if (this.provider === 'smtp') {
      const host = this.config.get('email.smtp.host', { infer: true });
      const port = this.config.get('email.smtp.port', { infer: true });
      const user = this.config.get('email.smtp.user', { infer: true });
      const password = this.config.get('email.smtp.password', { infer: true });
      if (!host || !port || !user || !password) throw new Error('SMTP delivery requires MAIL_HOST, MAIL_PORT, MAIL_USER, and MAIL_PASSWORD.');
      this.smtp = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass: password } });
    } else {
      const apiKey = this.config.get('email.resendApiKey', { infer: true });
      if (!apiKey) throw new Error('Resend delivery requires RESEND_API_KEY.');
      this.resend = new Resend(apiKey);
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.provider !== 'smtp' || !this.smtp) return;
    try {
      await this.smtp.verify();
      this.logger.log('SMTP transport connection verified.');
    } catch {
      this.logger.error('SMTP transport connection verification failed. Check MAIL_HOST, MAIL_PORT, and Mailtrap credentials.');
      throw new Error('SMTP transport could not connect. Check the email provider configuration.');
    }
  }

  async sendVerification(to: string, rawToken: string): Promise<void> {
    const url = this.frontendLink(`/verify-email?token=${encodeURIComponent(rawToken)}`);
    await this.sendTemplate(to, 'Verify your ORIGIN account', 'Verify your email address', 'Confirm your email to finish setting up your ORIGIN account.', url, 'Verify email address', 'This link expires in 24 hours.');
  }

  async sendPasswordReset(to: string, rawToken: string): Promise<void> {
    const url = this.frontendLink(`/reset-password?token=${encodeURIComponent(rawToken)}`);
    await this.sendTemplate(to, 'Reset your ORIGIN password', 'Reset your password', 'We received a request to reset your ORIGIN account password.', url, 'Reset password', 'This link expires in 1 hour. If you did not request a reset, you can ignore this message.');
  }

  async sendPasswordChanged(to: string): Promise<void> {
    await this.sendTemplate(to, 'Your ORIGIN password was changed', 'Password changed', 'The password for your ORIGIN account was changed. If this was not you, contact ORIGIN support immediately.');
  }

  async sendOrderConfirmation(to: string, orderId: string, status: string): Promise<void> {
    const url = this.frontendLink('/dashboard/buyer');
    await this.sendTemplate(to, `ORIGIN order ${orderId}`, 'Order received', `Your order ${orderId} was created with status ${status}.`, url, 'View your orders');
  }

  async sendSellerApplicationReceived(to: string, businessName: string): Promise<void> {
    await this.sendTemplate(to, 'ORIGIN seller application received', 'Application received', `We received the seller application for ${businessName}. The ORIGIN team will review the submitted profile and documents.`);
  }

  async sendSellerApplicationAdmin(to: string, businessName: string, sellerId: string): Promise<void> {
    const url = this.frontendLink(`/admin/?section=sellers&record=${encodeURIComponent(sellerId)}`);
    await this.sendTemplate(to, 'ORIGIN seller application needs review', 'Seller application submitted', `${businessName} submitted a seller application for verification.`, url, 'Review application');
  }

  async sendWholesaleConfirmation(to: string, requestId: string): Promise<void> {
    const url = this.frontendLink('/dashboard/wholesale');
    await this.sendTemplate(to, `ORIGIN wholesale request ${requestId}`, 'Wholesale request received', `Your wholesale request ${requestId} was submitted successfully.`, url, 'View wholesale requests');
  }

  async sendWholesaleSellerNotice(to: string, requestId: string): Promise<void> {
    const url = this.frontendLink(`/wholesale?request=${encodeURIComponent(requestId)}`);
    await this.sendTemplate(to, 'New ORIGIN wholesale inquiry', 'New wholesale inquiry', `A business buyer submitted a wholesale request (${requestId}) for one or more of your products.`, url, 'Review wholesale inquiries');
  }

  async sendWholesaleAdminNotice(to: string, requestId: string): Promise<void> {
    const url = this.frontendLink(`/admin/?section=trade&tab=wholesale&record=${encodeURIComponent(requestId)}`);
    await this.sendTemplate(to, 'ORIGIN wholesale request submitted', 'Wholesale request submitted', `A new wholesale request (${requestId}) is available for monitoring.`, url, 'Review wholesale request');
  }

  async sendSupportTicketAdminNotice(to: string, ticketId: string, subject: string): Promise<void> {
    const url = this.frontendLink(`/admin/?section=trade&tab=support&record=${encodeURIComponent(ticketId)}`);
    await this.sendTemplate(to, 'ORIGIN support ticket needs review', 'New support ticket', `A customer opened a support ticket: ${subject}.`, url, 'Review support ticket');
  }

  async sendStaffInvitation(to: string, fullName: string, role: string, rawToken: string): Promise<void> {
    const url = this.frontendLink(`/admin/invite?token=${encodeURIComponent(rawToken)}`);
    await this.sendTemplate(to, 'ORIGIN administrator invitation', `Hello ${fullName}`, `You have been invited to ORIGIN as ${role.replaceAll('_', ' ')}. This single-use invitation expires in 48 hours.`, url, 'Accept invitation');
  }

  async sendDevelopmentTest(to: string): Promise<void> {
    if ((this.config.get('nodeEnv', { infer: true }) ?? process.env.NODE_ENV ?? 'development') !== 'development') {
      throw new ServiceUnavailableException('Test email is available only in development.');
    }
    await this.sendTemplate(to, 'ORIGIN development email test', 'Mail delivery is working', 'This message confirms that the configured development email provider accepted a test message.');
  }

  private frontendLink(path: string): string {
    return `${this.frontendUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }

  private async sendTemplate(to: string, subject: string, heading: string, body: string, href?: string, linkLabel?: string, note?: string): Promise<void> {
    const safeHeading = escapeHtml(heading);
    const safeBody = escapeHtml(body);
    const safeNote = note ? `<p style="color:#666;font-size:13px">${escapeHtml(note)}</p>` : '';
    const safeLink = href && linkLabel
      ? `<p style="margin:28px 0"><a href="${escapeHtml(href)}" style="background:#2d6a4f;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;display:inline-block">${escapeHtml(linkLabel)}</a></p>`
      : '';
    const text = `${heading}\n\n${body}${href ? `\n\n${linkLabel ?? 'Open'}: ${href}` : ''}${note ? `\n\n${note}` : ''}`;
    const message: EmailMessage = {
      to,
      subject,
      text,
      html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto"><h2 style="color:#1a1a1a">${safeHeading}</h2><p>${safeBody}</p>${safeLink}${safeNote}</div>`,
    };
    await this.deliver(message);
  }

  private async deliver(message: EmailMessage): Promise<void> {
    if (this.provider === 'disabled') throw new ServiceUnavailableException('Email delivery is disabled in this environment.');
    const from = { name: this.fromName.replace(/[\r\n]/g, ''), address: this.fromEmail };
    try {
      if (this.provider === 'smtp' && this.smtp) {
        const result = await this.smtp.sendMail({ from, ...message });
        if (!result.accepted?.length || result.rejected?.length) throw new Error('SMTP did not accept the recipient.');
      } else if (this.provider === 'resend' && this.resend) {
        const { data, error } = await this.resend.emails.send({ from: `${from.name} <${from.address}>`, ...message });
        if (error || !data?.id) throw new Error('Resend did not accept the message.');
      } else {
        throw new Error('Email transport is unavailable.');
      }
      this.logger.log(`Message accepted by ${this.provider} provider.`);
    } catch {
      this.logger.error(`Email delivery failed through ${this.provider}.`);
      throw new ServiceUnavailableException('Email delivery failed. Please try again later.');
    }
  }
}
