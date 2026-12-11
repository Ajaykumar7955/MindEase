const { z } = require('zod');

const startChallengeSchema = z.object({
  challengeId: z.string().uuid('Valid challenge ID is required'),
});

const updateChallengeProgressSchema = z.object({
  increment: z.coerce.number().int().min(1).max(10).default(1),
  status: z.enum(['active', 'completed', 'paused', 'skipped']).optional(),
});

const challengeFeedbackSchema = z.object({
  helpful: z.boolean(),
  reflectionNote: z.string().trim().max(500).nullable().optional(),
});

module.exports = {
  startChallengeSchema,
  updateChallengeProgressSchema,
  challengeFeedbackSchema,
};

