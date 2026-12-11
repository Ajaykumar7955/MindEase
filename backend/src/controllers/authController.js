const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');
const {
  REFRESH_COOKIE_NAME,
  setAuthCookies,
  clearAuthCookies,
} = require('../utils/jwt');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);
  res.status(201).json({
    success: true,
    message: 'Registration created. Please check your email for the 6-digit verification code.',
    data: result,
  });
});

const verifyOtp = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.verifyEmailOtp({
    email: req.body.email,
    otp: req.body.otp,
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  });

  setAuthCookies(res, accessToken, refreshToken);

  res.json({
    success: true,
    message: 'Email verified successfully. Welcome to MindEase!',
    data: { user },
  });
});

const resendOtp = asyncHandler(async (req, res) => {
  const result = await authService.resendOtp(req.body);
  res.json({
    success: true,
    message: result.message,
    data: result,
  });
});

const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.loginUser({
    email: req.body.email,
    password: req.body.password,
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  });

  setAuthCookies(res, accessToken, refreshToken);

  res.json({
    success: true,
    message: 'Logged in successfully',
    data: { user },
  });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  const { user, accessToken, refreshToken } = await authService.refreshSession({
    refreshToken: token,
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  });

  setAuthCookies(res, accessToken, refreshToken);

  res.json({
    success: true,
    data: { user },
  });
});

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logoutUser({ refreshToken: token });
  clearAuthCookies(res);
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.forgotPassword(req.body);
  res.json({
    success: true,
    message: result.message,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  res.json({
    success: true,
    message: result.message,
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: req.user },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.id, req.body);
  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: { user },
  });
});

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
};

