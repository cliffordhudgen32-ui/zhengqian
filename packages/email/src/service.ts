import nodemailer from 'nodemailer';
import { env } from '@autocash/config';
import { logger } from '@autocash/core';
import { EmailOptions, SendResult } from './types';

export class EmailService {
  private transporter: nodemailer.Transporter;
  private defaultFrom: string;

  constructor() {
    this.defaultFrom = env.EMAIL_FROM || 'noreply@autocash.com';

    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST || 'smtp.gmail.com',
      port: env.SMTP_PORT || 587,
      secure: false,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  async send(options: EmailOptions): Promise<SendResult> {
    try {
      const result = await this.transporter.sendMail({
        from: options.from || this.defaultFrom,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        replyTo: options.replyTo,
        attachments: options.attachments,
      });

      logger.info('Email sent', { messageId: result.messageId, to: options.to });
      return { success: true, messageId: result.messageId };
    } catch (error) {
      logger.error({ error, to: options.to }, 'Email send failed');
      return { success: false, error: (error as Error).message };
    }
  }

  async sendWelcome(to: string, name: string): Promise<SendResult> {
    return this.send({
      to,
      subject: 'Welcome to AutoCash OS!',
      html: `
        <h1>Welcome to AutoCash OS, ${name}!</h1>
        <p>We're excited to have you on board.</p>
        <p>AutoCash OS is an AI-powered platform that helps you automate your business operations.</p>
        <p>Get started by exploring the dashboard and setting up your first automation.</p>
        <p>Best regards,<br>The AutoCash Team</p>
      `,
    });
  }

  async sendInvoice(to: string, invoiceNumber: string, amount: number, paymentLink?: string): Promise<SendResult> {
    return this.send({
      to,
      subject: `Invoice ${invoiceNumber} - $${amount}`,
      html: `
        <h1>Invoice ${invoiceNumber}</h1>
        <p>A new invoice has been generated for your account.</p>
        <p><strong>Amount Due:</strong> $${amount}</p>
        ${paymentLink ? `<p><a href="${paymentLink}">Pay Now</a></p>` : ''}
        <p>Thank you for your business!</p>
        <p>Best regards,<br>The AutoCash Team</p>
      `,
    });
  }

  async sendPasswordReset(to: string, resetLink: string): Promise<SendResult> {
    return this.send({
      to,
      subject: 'Password Reset Request',
      html: `
        <h1>Password Reset Request</h1>
        <p>You have requested to reset your password.</p>
        <p><a href="${resetLink}">Click here to reset your password</a></p>
        <p>This link will expire in 24 hours.</p>
        <p>If you didn't request this, please ignore this email.</p>
        <p>Best regards,<br>The AutoCash Team</p>
      `,
    });
  }

  async sendProjectUpdate(to: string, projectName: string, status: string, progress: number): Promise<SendResult> {
    return this.send({
      to,
      subject: `Project Update: ${projectName}`,
      html: `
        <h1>Project Update</h1>
        <p><strong>Project:</strong> ${projectName}</p>
        <p><strong>Status:</strong> ${status}</p>
        <p><strong>Progress:</strong> ${progress}%</p>
        <div style="background:#eee;height:20px;border-radius:10px;margin:10px 0">
          <div style="background:#4caf50;height:100%;width:${progress}%;border-radius:10px"></div>
        </div>
        <p>Best regards,<br>The AutoCash Team</p>
      `,
    });
  }

  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      logger.info('Email service connected successfully');
      return true;
    } catch (error) {
      logger.error({ error }, 'Email service connection failed');
      return false;
    }
  }
}
