const AppError = require('../utils/AppError');
const { getSupabaseClient } = require('../config/supabase');
const {
  hashPassword,
  comparePassword,
  generateNumericOtp,
  sha256Hash,
  timingSafeEqualHex,
} = require('../utils/crypto');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/jwt');
const {
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
} = require('./emailService');

const OTP_EXPIRY_MINUTES = 10;
const REFRESH_EXPIRY_DAYS = 7;

function sanitizeUser(profile) {
  if (!profile) return null;
  const { password_hash: _ignored, ...safe } = profile;
  return safe;
}

async function createAndSendOtp({ userId, email, fullName, purpose }) {
  const supabase = getSupabaseClient();
  const nowIso = new Date().toISOString();

  // Invalidate prior unused codes for the same user & purpose
  await supabase
    .from('email_verification_codes')
    .update({ used_at: nowIso })
    .eq('user_id', userId)
    .eq('purpose', purpose)
    .is('used_at', null);

  const otp = generateNumericOtp(6);
  const codeHash = sha256Hash(`${email}:${purpose}:${otp}`);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();

  const { error: insertError } = await supabase.from('email_verification_codes').insert({
    user_id: userId,
    email,
    code_hash: codeHash,
    purpose,
    attempts: 0,
    max_attempts: 5,
    expires_at: expiresAt,
  });

  if (insertError) {
    throw new AppError('Failed to create verification code', 500, 'DB_ERROR');
  }

  if (purpose === 'email_verification') {
    await sendVerificationOtpEmail({ to: email, fullName, otp });
  } else {
    await sendPasswordResetEmail({ to: email, fullName, otp });
  }

  return { expiresAt };
}

async function issueSessionTokens({ user, userAgent = null, ipAddress = null }) {
  const supabase = getSupabaseClient();
  const accessToken = signAccessToken({ userId: user.id, email: user.email });
  const { token: refreshToken } = signRefreshToken({ userId: user.id, email: user.email });

  const tokenHash = sha256Hash(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase.from('refresh_tokens').insert({
    user_id: user.id,
    token_hash: tokenHash,
    user_agent: userAgent,
    ip_address: ipAddress,
    expires_at: expiresAt,
  });

  if (error) {
    throw new AppError('Failed to create session', 500, 'DB_ERROR');
  }

  return { accessToken, refreshToken };
}

async function registerUser({ fullName, email, password, institution, major, academicYear }) {
  const supabase = getSupabaseClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: existing, error: existingErr } = await supabase
    .from('profiles')
    .select('id, email, full_name, is_verified')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (existingErr) {
    console.error('[MindEase Auth] Profile lookup failed:', existingErr);
    throw new AppError(
      `Database error while checking account: ${existingErr.message}`,
      500,
      'DB_ERROR'
    );
  }

  const passwordHash = await hashPassword(password);
  let profile;

  if (existing) {
    if (existing.is_verified) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }
    const { data: updated, error: updateErr } = await supabase
      .from('profiles')
      .update({
        full_name: fullName,
        password_hash: passwordHash,
        institution: institution || null,
        major: major || null,
        academic_year: academicYear || null,
      })
      .eq('id', existing.id)
      .select('id, full_name, email, is_verified')
      .single();

    if (updateErr || !updated) {
      console.error('[MindEase Auth] Pending profile update failed:', updateErr);
      throw new AppError(
        `Could not update pending registration: ${updateErr?.message || 'Unknown error'}`,
        500,
        'DB_ERROR'
      );
    }
    profile = updated;
  } else {
    const { data: created, error: createErr } = await supabase
      .from('profiles')
      .insert({
        full_name: fullName,
        email: normalizedEmail,
        password_hash: passwordHash,
        is_verified: false,
        institution: institution || null,
        major: major || null,
        academic_year: academicYear || null,
      })
      .select('id, full_name, email, is_verified')
      .single();

    if (createErr || !created) {
      console.error('[MindEase Auth] Profile insert failed:', createErr);
      throw new AppError(
        `Failed to create user account: ${createErr?.message || 'Unknown error'}`,
        500,
        'DB_ERROR'
      );
    }
    profile = created;
  }

  const { expiresAt } = await createAndSendOtp({
    userId: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    purpose: 'email_verification',
  });

  return {
    email: profile.email,
    expiresAt,
  };
}

async function verifyCode({ email, otp, purpose }) {
  const supabase = getSupabaseClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: user } = await supabase
    .from('profiles')
    .select('*')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (!user) {
    throw new AppError('Invalid verification code or email', 400, 'INVALID_OTP');
  }

  const { data: record } = await supabase
    .from('email_verification_codes')
    .select('*')
    .eq('user_id', user.id)
    .eq('purpose', purpose)
    .is('used_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!record) {
    throw new AppError('No active verification code found. Please request a new one.', 400, 'OTP_NOT_FOUND');
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    throw new AppError('Verification code has expired. Please request a new one.', 400, 'OTP_EXPIRED');
  }

  if (record.attempts >= record.max_attempts) {
    throw new AppError(
      'Maximum verification attempts exceeded. Please request a new code.',
      429,
      'OTP_MAX_ATTEMPTS'
    );
  }

  const candidateHash = sha256Hash(`${normalizedEmail}:${purpose}:${otp}`);
  const isMatch = timingSafeEqualHex(candidateHash, record.code_hash);

  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    await supabase
      .from('email_verification_codes')
      .update({ attempts: nextAttempts })
      .eq('id', record.id);

    const remaining = Math.max(0, record.max_attempts - nextAttempts);
    throw new AppError(
      remaining > 0
        ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Incorrect code. Maximum attempts reached; please request a new code.',
      400,
      'INVALID_OTP'
    );
  }

  await supabase
    .from('email_verification_codes')
    .update({ used_at: new Date().toISOString() })
    .eq('id', record.id);

  return user;
}

async function verifyEmailOtp({ email, otp, userAgent, ipAddress }) {
  const supabase = getSupabaseClient();
  const user = await verifyCode({ email, otp, purpose: 'email_verification' });

  const { data: updatedUser, error } = await supabase
    .from('profiles')
    .update({ is_verified: true, last_login_at: new Date().toISOString() })
    .eq('id', user.id)
    .select('*')
    .single();

  if (error || !updatedUser) {
    throw new AppError('Failed to verify account', 500, 'DB_ERROR');
  }

  const tokens = await issueSessionTokens({ user: updatedUser, userAgent, ipAddress });
  return { user: sanitizeUser(updatedUser), ...tokens };
}

async function resendOtp({ email, purpose }) {
  const supabase = getSupabaseClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: user } = await supabase
    .from('profiles')
    .select('id, email, full_name, is_verified')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (!user) {
    return { message: 'If an account matches this email, a new code has been sent.' };
  }

  if (purpose === 'email_verification' && user.is_verified) {
    throw new AppError('This email is already verified. You can log in directly.', 400, 'ALREADY_VERIFIED');
  }

  const { expiresAt } = await createAndSendOtp({
    userId: user.id,
    email: user.email,
    fullName: user.full_name,
    purpose,
  });

  return {
    message: 'A fresh verification code has been sent to your email.',
    expiresAt,
  };
}

async function loginUser({ email, password, userAgent, ipAddress }) {
  const supabase = getSupabaseClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: user } = await supabase
    .from('profiles')
    .select('*')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const valid = await comparePassword(password, user.password_hash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_verified) {
    throw new AppError(
      'Your email is not verified yet. Please verify using the OTP sent to your email.',
      403,
      'EMAIL_NOT_VERIFIED'
    );
  }

  await supabase
    .from('profiles')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', user.id);

  const tokens = await issueSessionTokens({ user, userAgent, ipAddress });
  return { user: sanitizeUser(user), ...tokens };
}

async function refreshSession({ refreshToken, userAgent, ipAddress }) {
  if (!refreshToken) {
    throw new AppError('Refresh token missing', 401, 'UNAUTHENTICATED');
  }

  const decoded = verifyRefreshToken(refreshToken);
  const supabase = getSupabaseClient();
  const tokenHash = sha256Hash(refreshToken);

  const { data: storedToken } = await supabase
    .from('refresh_tokens')
    .select('*')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .maybeSingle();

  if (!storedToken || new Date(storedToken.expires_at).getTime() < Date.now()) {
    throw new AppError('Session expired. Please log in again.', 401, 'REFRESH_EXPIRED');
  }

  const { data: user } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', decoded.sub)
    .maybeSingle();

  if (!user || !user.is_verified) {
    throw new AppError('Account not found or unverified', 401, 'UNAUTHENTICATED');
  }

  // Rotate refresh token
  await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', storedToken.id);

  const tokens = await issueSessionTokens({ user, userAgent, ipAddress });
  return { user: sanitizeUser(user), ...tokens };
}

async function logoutUser({ refreshToken }) {
  if (!refreshToken) return;
  const supabase = getSupabaseClient();
  const tokenHash = sha256Hash(refreshToken);

  await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('token_hash', tokenHash)
    .is('revoked_at', null);
}

async function forgotPassword({ email }) {
  const supabase = getSupabaseClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: user } = await supabase
    .from('profiles')
    .select('id, email, full_name, is_verified')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (user) {
    await createAndSendOtp({
      userId: user.id,
      email: user.email,
      fullName: user.full_name,
      purpose: 'password_reset',
    });
  }

  return {
    message: 'If an account exists for that email, a 6-digit password reset code has been sent.',
  };
}

async function resetPassword({ email, otp, password }) {
  const supabase = getSupabaseClient();
  const user = await verifyCode({ email, otp, purpose: 'password_reset' });

  const newHash = await hashPassword(password);
  const { error } = await supabase
    .from('profiles')
    .update({ password_hash: newHash, is_verified: true })
    .eq('id', user.id);

  if (error) {
    throw new AppError('Failed to update password', 500, 'DB_ERROR');
  }

  // Revoke all active refresh tokens
  await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('revoked_at', null);

  return { message: 'Your password has been reset. You can now log in.' };
}

async function updateProfile(userId, updates) {
  const supabase = getSupabaseClient();
  const payload = {};
  if (updates.fullName !== undefined) payload.full_name = updates.fullName;
  if (updates.institution !== undefined) payload.institution = updates.institution;
  if (updates.major !== undefined) payload.major = updates.major;
  if (updates.academicYear !== undefined) payload.academic_year = updates.academicYear;

  if (updates.notificationPreferences) {
    const { data: current } = await supabase
      .from('profiles')
      .select('notification_preferences')
      .eq('id', userId)
      .single();

    payload.notification_preferences = {
      ...(current?.notification_preferences || {}),
      ...updates.notificationPreferences,
    };
  }

  const { data: updated, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !updated) {
    throw new AppError('Failed to update profile', 500, 'DB_ERROR');
  }

  return sanitizeUser(updated);
}

module.exports = {
  sanitizeUser,
  registerUser,
  verifyEmailOtp,
  resendOtp,
  loginUser,
  refreshSession,
  logoutUser,
  forgotPassword,
  resetPassword,
  updateProfile,
};

