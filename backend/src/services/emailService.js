const { getResendClient } = require('../config/resend');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');

async function sendAndVerify(payload) {
  const resend = getResendClient();
  const result = await resend.emails.send(payload);
  if (result?.error) {
    console.error('[MindEase Resend Error]', result.error);
    throw new AppError(
      result.error.message || 'Failed to deliver email via Resend',
      502,
      'EMAIL_DELIVERY_ERROR'
    );
  }
  return result;
}

async function sendVerificationOtpEmail({ to, fullName, otp }) {
  const safeName = fullName || 'Student';

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; background: #faf9ff; border-radius: 16px; border: 1px solid #ede9fe;">
      <div style="margin-bottom: 24px;">
        <span style="display: inline-block; padding: 6px 12px; background: #ede9fe; color: #5b21b6; border-radius: 999px; font-size: 12px; font-weight: 600;">MindEase Security</span>
      </div>
      <h2 style="color: #1e1b4b; margin: 0 0 12px; font-size: 22px;">Verify your MindEase email</h2>
      <p style="color: #475569; line-height: 1.6; margin: 0 0 24px;">
        Hi ${safeName}, use the 6-digit verification code below to activate your MindEase account. This code expires in <strong>10 minutes</strong>.
      </p>
      <div style="background: #ffffff; border: 1px solid #ddd6fe; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 32px; letter-spacing: 8px; font-weight: 700; color: #4c1d95;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
        If you did not create a MindEase account, you can safely ignore this email.
      </p>
    </div>
  `;

  return sendAndVerify({
    from: env.resendFromEmail,
    to: [to],
    subject: `${otp} is your MindEase verification code`,
    html,
  });
}

async function sendPasswordResetEmail({ to, fullName, otp }) {
  const safeName = fullName || 'Student';
  const resetUrl = `${env.frontendUrl}/reset-password?email=${encodeURIComponent(to)}`;

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; background: #faf9ff; border-radius: 16px; border: 1px solid #ede9fe;">
      <div style="margin-bottom: 24px;">
        <span style="display: inline-block; padding: 6px 12px; background: #dbeafe; color: #1d4ed8; border-radius: 999px; font-size: 12px; font-weight: 600;">Password Reset</span>
      </div>
      <h2 style="color: #1e1b4b; margin: 0 0 12px; font-size: 22px;">Reset your MindEase password</h2>
      <p style="color: #475569; line-height: 1.6; margin: 0 0 20px;">
        Hi ${safeName}, we received a request to reset your password. Enter this 6-digit code on the reset page within <strong>10 minutes</strong>:
      </p>
      <div style="background: #ffffff; border: 1px solid #ddd6fe; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 32px; letter-spacing: 8px; font-weight: 700; color: #4c1d95;">${otp}</span>
      </div>
      <p style="margin: 0 0 20px;">
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 20px; background: #5b21b6; color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 14px;">Open Password Reset</a>
      </p>
      <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
        If you did not request a password reset, no action is needed and your current password remains unchanged.
      </p>
    </div>
  `;

  return sendAndVerify({
    from: env.resendFromEmail,
    to: [to],
    subject: 'MindEase Password Reset Code',
    html,
  });
}

module.exports = {
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
};

