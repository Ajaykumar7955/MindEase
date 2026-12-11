const { z } = require('zod');
const { passwordSchema } = require('./authValidators');

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required to confirm account deletion'),
  confirmation: z.literal('DELETE MY ACCOUNT', {
    errorMap: () => ({ message: 'Please type DELETE MY ACCOUNT to confirm' }),
  }),
});

const allowedRecordCategories = [
  'checkins',
  'journals',
  'academic',
  'challenges',
  'scenarios',
];

module.exports = {
  changePasswordSchema,
  deleteAccountSchema,
  allowedRecordCategories,
};

