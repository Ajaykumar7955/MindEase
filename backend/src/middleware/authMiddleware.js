const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ACCESS_COOKIE_NAME, verifyAccessToken } = require('../utils/jwt');
const { getSupabaseClient } = require('../config/supabase');

const authenticate = asyncHandler(async (req, _res, next) => {
  let token = req.cookies?.[ACCESS_COOKIE_NAME];

  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }

  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const decoded = verifyAccessToken(token);
  const supabase = getSupabaseClient();

  const { data: user, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, email, is_verified, institution, major, academic_year, notification_preferences, created_at, updated_at'
    )
    .eq('id', decoded.sub)
    .single();

  if (error || !user) {
    throw new AppError('User account not found', 401, 'UNAUTHENTICATED');
  }

  if (!user.is_verified) {
    throw new AppError('Please verify your email address first', 403, 'EMAIL_NOT_VERIFIED');
  }

  req.user = user;
  next();
});

module.exports = { authenticate };

