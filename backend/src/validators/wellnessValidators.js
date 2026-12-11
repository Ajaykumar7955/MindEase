const { z } = require('zod');

const checkinCreateSchema = z.object({
  checkinDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'checkinDate must be YYYY-MM-DD')
    .optional(),
  mood: z.coerce.number().int().min(1).max(5),
  stress: z.coerce.number().int().min(1).max(5),
  energy: z.coerce.number().int().min(1).max(5),
  sleepHours: z.coerce.number().min(0).max(24),
  academicLoad: z.coerce.number().int().min(1).max(5).default(3),
  stressTriggers: z.array(z.string().trim().min(1).max(50)).max(12).default([]),
  note: z.string().trim().max(2000).nullable().optional(),
});

const checkinUpdateSchema = z.object({
  mood: z.coerce.number().int().min(1).max(5).optional(),
  stress: z.coerce.number().int().min(1).max(5).optional(),
  energy: z.coerce.number().int().min(1).max(5).optional(),
  sleepHours: z.coerce.number().min(0).max(24).optional(),
  academicLoad: z.coerce.number().int().min(1).max(5).optional(),
  stressTriggers: z.array(z.string().trim().min(1).max(50)).max(12).optional(),
  note: z.string().trim().max(2000).nullable().optional(),
});

const journalCreateSchema = z.object({
  title: z.string().trim().max(160).nullable().optional(),
  content: z.string().trim().min(1, 'Journal entry cannot be empty').max(4000),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  moodSnapshot: z.coerce.number().int().min(1).max(5).nullable().optional(),
});

module.exports = {
  checkinCreateSchema,
  checkinUpdateSchema,
  journalCreateSchema,
};

