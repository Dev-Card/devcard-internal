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

interface TicketEmailData {
  email: string;
  attendeeName: string;
  eventName: string;
  ticketNumber: string;
  qrCode: string;
}

interface RegistrationCancellationEmailData {
  email: string;
  attendeeName: string;
  eventName: string;
}

interface RegistrationCancellationEmailData {
  email: string;
  attendeeName: string;
  eventName: string;
}

interface TicketRevokedEmailData {
  email: string;
  attendeeName: string;
  eventName: string;
  ticketNumber: string;
}

interface OrganisationInvitationEmailData {
  email: string;
  name: string;
  organisationName: string;
  invitedBy: string;
  invitationToken: string;
}

interface SpeakerInvitationEmailData {
  email: string;
  name: string;
  eventName: string;
}

interface SponsorInvitationEmailData {
  email: string;
  name: string;
  eventName: string;
}

interface CommunicationTestEmailData {
  email: string;
  subject: string;
  message: string;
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
  // const verificationUrl =
  //   `${config.publicAppUrl}/verify-email?token=${encodeURIComponent(verificationToken)}`;
  const verificationUrl =
  `${config.backend_url}/organizers/auth/verify-email?token=${encodeURIComponent(verificationToken)}`;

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

export async function sendTicketEmail({
  email,
  attendeeName,
  eventName,
  ticketNumber,
  qrCode,
}: TicketEmailData): Promise<void> {

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Your Event Ticket</title>
      </head>

      <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:Arial,sans-serif;">

        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td align="center" style="padding:40px 16px;">

              <table width="100%" cellpadding="0" cellspacing="0"
                border="0"
                style="max-width:520px;background:#ffffff;border-radius:12px;">

                <tr>
                  <td style="padding:40px 32px;text-align:center;">

                    <h1 style="color:#18181b;font-size:26px;">
                      Your Ticket is Confirmed!
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(attendeeName)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Your registration for the following event has been confirmed.
                    </p>

                    <h2 style="color:#18181b;font-size:21px;">
                      ${escapeHtml(eventName)}
                    </h2>

                    <div style="background:#f4f4f5;border-radius:8px;padding:16px;margin:24px 0;">
                      <p style="color:#71717a;font-size:12px;margin:0 0 8px;">
                        TICKET NUMBER
                      </p>

                      <h3 style="color:#18181b;font-size:18px;margin:0;">
                        ${escapeHtml(ticketNumber)}
                      </h3>
                    </div>

                    <h3 style="color:#18181b;font-size:17px;">
                      Your Entry QR Code
                    </h3>

                    <p style="color:#52525b;font-size:14px;line-height:22px;">
                      Present this QR code at the event entrance for verification.
                    </p>

                    <img
                      src="${qrCode}"
                      alt="Your event ticket QR code"
                      width="240"
                      height="240"
                      style="display:block;margin:20px auto;max-width:100%;"
                    />

                    <p style="color:#71717a;font-size:13px;line-height:21px;">
                      Keep this QR code private. It is your unique entry credential.
                      Do not share it with anyone else.
                    </p>

                    <hr style="border:0;border-top:1px solid #e4e4e7;margin:30px 0;" />

                    <p style="color:#a1a1aa;font-size:12px;line-height:20px;">
                      This is an automated ticket confirmation email.
                      Please keep this email until the event is over.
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
      subject: `Your Ticket: ${eventName}`,
      html,
      text: `
          Hello ${attendeeName},

          Your registration for ${eventName} has been confirmed.

          Ticket Number: ${ticketNumber}

          Present your QR code at the event entrance.
      `,
    });

  } catch (error) {
    logger.error('Failed to send ticket confirmation email', {
      email,
      ticketNumber,
      error,
    });

    throw error;
  }
}

export async function sendRegistrationCancellationEmail({
  email,
  attendeeName,
  eventName,
}: RegistrationCancellationEmailData): Promise<void> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Registration Cancelled</title>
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
                      Registration Cancelled
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(attendeeName)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      We regret to inform you that your registration
                      for the following event has been cancelled:
                    </p>

                    <h2 style="color:#18181b;font-size:20px;">
                      ${escapeHtml(eventName)}
                    </h2>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Your registration is no longer active, and you
                      will no longer be able to use it to enter this event.
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      If you have any questions regarding this cancellation,
                      please contact the event organizer.
                    </p>

                    <hr style="border:0;border-top:1px solid #e4e4e7;margin:30px 0;" />

                    <p style="color:#a1a1aa;font-size:12px;line-height:20px;">
                      This is an automated notification regarding
                      your event registration.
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
      subject: `Registration Cancelled: ${eventName}`,
      html,
      text: `
Hello ${attendeeName},

Your registration for "${eventName}" has been cancelled.

Your registration is no longer active, and you will no longer
be able to use it to enter this event.

If you have any questions regarding this cancellation,
please contact the event organizer.
      `,
    });
  } catch (error) {
    logger.error('Failed to send registration cancellation email', {
      email,
      eventName,
      error,
    });

    throw error;
  }
}

export const sendTicketRevokedEmail = async ({
  email,
  attendeeName,
  eventName,
  ticketNumber,
}: TicketRevokedEmailData) => {
  try {
    await transporter.sendMail({
      from: config.smtp_user,
      to: email,
      subject: `Ticket Revoked - ${eventName}`,
      html: `
        <!DOCTYPE html>
        <html>
          <body>
            <h2>Your ticket has been revoked</h2>

            <p>Hello ${escapeHtml(attendeeName)},</p>

            <p>
              Your ticket for
              <strong>${escapeHtml(eventName)}</strong>
              has been revoked.
            </p>

            <p>
              <strong>Ticket Number:</strong>
              ${escapeHtml(ticketNumber)}
            </p>

            <p>
              If you have questions regarding this revocation,
              please contact the event organizer.
            </p>

            <p>Thank you.</p>
          </body>
        </html>
      `,
    });
  } catch (error) {
    logger.error('Failed to send ticket revocation email', {
      error,
      email,
    });
    throw error;
  }
};

export async function sendReisueEmail({
  email,
  attendeeName,
  eventName,
  ticketNumber,
  qrCode,
}: TicketEmailData): Promise<void> {

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Your Event Ticket</title>
      </head>

      <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:Arial,sans-serif;">

        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td align="center" style="padding:40px 16px;">

              <table width="100%" cellpadding="0" cellspacing="0"
                border="0"
                style="max-width:520px;background:#ffffff;border-radius:12px;">

                <tr>
                  <td style="padding:40px 32px;text-align:center;">

                    <h1 style="color:#18181b;font-size:26px;">
                      Your Ticket is Confirmed!
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(attendeeName)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Your registration for the following event has been confirmed.
                    </p>

                    <h2 style="color:#18181b;font-size:21px;">
                      ${escapeHtml(eventName)}
                    </h2>

                    <div style="background:#f4f4f5;border-radius:8px;padding:16px;margin:24px 0;">
                      <p style="color:#71717a;font-size:12px;margin:0 0 8px;">
                        TICKET NUMBER
                      </p>

                      <h3 style="color:#18181b;font-size:18px;margin:0;">
                        ${escapeHtml(ticketNumber)}
                      </h3>
                    </div>

                    <h3 style="color:#18181b;font-size:17px;">
                      Your Entry QR Code
                    </h3>

                    <p style="color:#52525b;font-size:14px;line-height:22px;">
                      Present this QR code at the event entrance for verification.
                    </p>

                    <img
                      src="${qrCode}"
                      alt="Your event ticket QR code"
                      width="240"
                      height="240"
                      style="display:block;margin:20px auto;max-width:100%;"
                    />

                    <p style="color:#71717a;font-size:13px;line-height:21px;">
                      Keep this QR code private. It is your unique entry credential.
                      Do not share it with anyone else.
                    </p>

                    <hr style="border:0;border-top:1px solid #e4e4e7;margin:30px 0;" />

                    <p style="color:#a1a1aa;font-size:12px;line-height:20px;">
                      This is an automated ticket confirmation email.
                      Please keep this email until the event is over.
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
      subject: `Your Ticket: ${eventName}`,
      html,
      text: `
          Hello ${attendeeName},

          Your ticket has been successfully reissued.
          
          Ticket Number: ${ticketNumber}

          Please present your new QR code at the event entrance.

          Regards,
          Event Team
      `,
    });

  } catch (error) {
    logger.error('Failed to send ticket confirmation email', {
      email,
      ticketNumber,
      error,
    });

    throw error;
  }
}

export async function sendOrganisationInvitationEmail({
  email,
  name,
  organisationName,
  invitedBy,
  invitationToken,
}: OrganisationInvitationEmailData): Promise<void> {
  const invitationUrl = `${config.publicAppUrl}/organisations/invitations/accept?token=${encodeURIComponent(invitationToken)}`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Organisation Invitation</title>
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
                      You're Invited!
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(name)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      <strong>${escapeHtml(invitedBy)}</strong>
                      has invited you to join
                      <strong>${escapeHtml(organisationName)}</strong>.
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Accept the invitation below to become a member of this organisation.
                    </p>

                    <a href="${escapeHtml(invitationUrl)}"
                      style="display:inline-block;background:#2563eb;color:#ffffff;
                      text-decoration:none;padding:14px 28px;border-radius:6px;
                      font-size:15px;font-weight:bold;">
                      Accept Invitation
                    </a>

                    <p style="color:#a1a1aa;font-size:12px;margin-top:30px;">
                      If you weren't expecting this invitation, you can ignore this email.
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
      subject: `Invitation to join ${organisationName}`,
      html,
      text: `Hello ${name}, ${invitedBy} has invited you to join ${organisationName}. Accept your invitation here: ${invitationUrl}`,
    });
  } catch (error) {
    logger.error('Failed to send organisation invitation email');
    throw error;
  }
}

export async function sendSpeakerInvitationEmail({
  email,
  name,
  eventName,
}: SpeakerInvitationEmailData): Promise<void> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Speaker Invitation</title>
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
                      You're Invited to Speak!
                    </h1>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Hello ${escapeHtml(name)},
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Congratulations! Your speaker application has been approved.
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      We are pleased to invite you to participate as a speaker
                      at <strong>${escapeHtml(eventName)}</strong>.
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      We appreciate your interest and look forward to having
                      you share your knowledge and experience with our audience.
                    </p>

                    <p style="color:#52525b;font-size:15px;line-height:24px;">
                      Please get in touch with the event organizers for
                      further details regarding your session and scheduling.
                    </p>

                    <hr style="border:0;border-top:1px solid #e4e4e7;margin:30px 0;" />

                    <p style="color:#a1a1aa;font-size:12px;">
                      This invitation was sent to you regarding your speaker
                      application for ${escapeHtml(eventName)}.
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
      subject: `Speaker Invitation - ${eventName}`,
      html,
      text: `Hello ${name},

Your speaker application has been approved. We are pleased to invite you to participate as a speaker at ${eventName}.

We look forward to having you share your knowledge and experience with our audience.

Please contact the event organizers for further details regarding your session and scheduling.`,
    });
  } catch (error) {
    logger.error('Failed to send speaker invitation email', {
      error,
      email,
      eventName,
    });
    throw error;
  }
}

export async function sendSponsorInvitationEmail({
  email,
  name,
  eventName,
}: SponsorInvitationEmailData): Promise<void> {
  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
        <h2>Sponsorship Invitation</h2>

        <p>Hello ${escapeHtml(name)},</p>

        <p>
          We are pleased to invite you to become a sponsor of
          <strong>${escapeHtml(eventName)}</strong>.
        </p>

        <p>
          We believe your organization would be a valuable partner for this event.
          We would be glad to discuss the available sponsorship opportunities
          and how we can work together.
        </p>

        <p>
          If you are interested, please reply to this email so we can share
          the next steps.
        </p>

        <p>Best regards,<br />The ${escapeHtml(eventName)} Team</p>
      </body>
    </html>
  `;

  try {
    await transporter.sendMail({
      from: config.smtp_from,
      to: email,
      subject: `Sponsorship Invitation - ${eventName}`,
      html,
      text: `Hello ${name},

We are pleased to invite you to become a sponsor of ${eventName}.

We believe your organization would be a valuable partner for this event. We would be glad to discuss the available sponsorship opportunities and how we can work together.

If you are interested, please reply to this email so we can share the next steps.

Best regards,
The ${eventName} Team`,
    });
  } catch (error) {
    logger.error('Failed to send sponsor invitation email', {
      error,
      email,
      eventName,
    });

    throw error;
  }
}

export async function sendCommunicationTestEmail({
  email,
  subject,
  message,
  eventName,
}: CommunicationTestEmailData): Promise<void> {
  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
        <h2>${escapeHtml(subject)}</h2>
        <p>${escapeHtml(message).replace(/\n/g, '<br />')}</p>
        <p>Test email for ${escapeHtml(eventName)}.</p>
      </body>
    </html>
  `;

  try {
    await transporter.sendMail({
      from: config.smtp_from,
      to: email,
      subject,
      html,
      text: message,
    });
  } catch (error) {
    logger.error('Failed to send communication test email', {
      error,
      email,
      eventName,
    });

    throw error;
  }
}