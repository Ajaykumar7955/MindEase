const { z } = require('zod');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be under 128 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number');

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: passwordSchema,
    confirmPassword: z.string(),
    institution: z.string().trim().max(150).optional(),
    major: z.string().trim().max(150).optional(),
    academicYear: z.string().trim().max(50).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

const resendOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  purpose: z.enum(['email_verification', 'password_reset']).default('email_verification'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

const resetPasswordSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Reset code must be 6 digits'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  institution: z.string().trim().max(150).nullable().optional(),
  major: z.string().trim().max(150).nullable().optional(),
  academicYear: z.string().trim().max(50).nullable().optional(),
  notificationPreferences: z
    .object({
      email_digest: z.boolean().optional(),
      stress_alerts: z.boolean().optional(),
      academic_reminders: z.boolean().optional(),
      challenge_reminders: z.boolean().optional(),
    })
    .optional(),
});

module.exports = {
  passwordSchema,
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
};

