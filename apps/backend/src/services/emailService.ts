import nodemailer from 'nodemailer';
import config from '../config';
import { logger } from '../utils/logger';

interface VerificationEmailData {
  email: string;
  organizerName: string;
  verificationToken: string;
}

interface EventCancellationEmailData {
  email: string;
  attendeeName: string;
  eventName: string;
}

const transporter = nodemailer.createTransport({
  host: config.smtp_host,
  port: config.smtp_port,
  secure: config.smtp_port === 465,
  auth: {
    user: config.smtp_user,
    pass: config.smtp_password,
  },
});

export async function sendVerificationEmail({
  email,
  organizerName,
  verificationToken,
}: VerificationEmailData): Promise<void> {
  const verificationUrl =
    `${config.publicAppUrl}/verify-email?token=${encodeURIComponent(verificationToken)}`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Verify your email</title>
      </head>

      <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:Arial,sans-serif;">

        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td align="center" style="padding:40px 16px;">

              <table width="100%" cellpadding="0" cellspacing="0"
                border="0"
                style="max-width:520px;background:#ffffff;border-radius:10px;">

                <tr>
                  <td style="padding:40px 32px;text-align:center;">

                    <h1 style="color:#18181b;font-size:24px;">
                      Verify your email address
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(organizerName)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Thank you for creating your organizer account.
                      Please verify your email address to continue.
                    </p>

                    <table cellpadding="0" cellspacing="0"
                      border="0" align="center"
                      style="margin:30px auto;">
                      <tr>
                        <td bgcolor="#2563eb" style="border-radius:6px;">
                          <a href="${escapeHtml(verificationUrl)}"
                            style="display:inline-block;padding:14px 28px;
                            color:#ffffff;text-decoration:none;font-size:15px;
                            font-weight:bold;">
                            Verify Email
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="color:#71717a;font-size:13px;line-height:22px;">
                      This verification link expires in 15 minutes.
                    </p>

                    <p style="color:#71717a;font-size:13px;line-height:22px;">
                      If the button doesn't work, copy and paste this link
                      into your browser:
                    </p>

                    <p style="font-size:12px;word-break:break-all;">
                      <a href="${escapeHtml(verificationUrl)}"
                        style="color:#2563eb;">
                        ${escapeHtml(verificationUrl)}
                      </a>
                    </p>

                    <hr style="border:0;border-top:1px solid #e4e4e7;margin:30px 0;" />

                    <p style="color:#a1a1aa;font-size:12px;">
                      If you didn't create this account, you can ignore
                      this email.
                    </p>

                  </td>
                </tr>
              </table>

            </td>
          </tr>
        </table>

      </body>
    </html>
  `;

  try {
    await transporter.sendMail({
      from: config.smtp_from,
      to: email,
      subject: 'Verify your email address',
      html,
      text: `Hello ${organizerName}, verify your email using this link: ${verificationUrl}. This link expires in 15 minutes.`,
    });
  } catch (error) {
    logger.error('Failed to send verification email');
    throw error;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[char];
  });
}

export async function sendEventCancellationEmail({
  email,
  attendeeName,
  eventName,
}: EventCancellationEmailData): Promise<void> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Event Cancelled</title>
      </head>

      <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:Arial,sans-serif;">

        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td align="center" style="padding:40px 16px;">

              <table width="100%" cellpadding="0" cellspacing="0"
                border="0"
                style="max-width:520px;background:#ffffff;border-radius:10px;">

                <tr>
                  <td style="padding:40px 32px;text-align:center;">

                    <h1 style="color:#18181b;font-size:24px;">
                      Event Cancelled
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(attendeeName)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      We regret to inform you that the following event has been cancelled:
                    </p>

                    <h2 style="color:#18181b;font-size:20px;">
                      ${escapeHtml(eventName)}
                    </h2>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      We apologize for any inconvenience this may cause.
                      Thank you for your interest and understanding.
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      If you made a payment for this event, any applicable
                      refund will be processed according to the event's
                      refund policy.
                    </p>

                    <hr style="border:0;border-top:1px solid #e4e4e7;margin:30px 0;" />

                    <p style="color:#a1a1aa;font-size:12px;">
                      This is an automated notification regarding the cancellation
                      of an event you registered for.
                    </p>

                  </td>
                </tr>
              </table>

            </td>
          </tr>
        </table>

      </body>
    </html>
  `;

  try {
    await transporter.sendMail({
      from: config.smtp_from,
      to: email,
      subject: `Event Cancelled: ${eventName}`,
      html,
      text: `Hello ${attendeeName}, the event "${eventName}" has been cancelled. We apologize for any inconvenience. If you made a payment, any applicable refund will be processed according to the event's refund policy.`,
    });
  } catch (error) {
    logger.error('Failed to send event cancellation email');
    throw error;
  }
}