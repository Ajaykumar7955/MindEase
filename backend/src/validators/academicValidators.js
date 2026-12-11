const { z } = require('zod');

const categories = [
  'examination',
  'assignment',
  'project',
  'presentation',
  'placement_test',
  'technical_interview',
  'other',
];

const priorities = ['low', 'medium', 'high', 'critical'];

const academicCreateSchema = z.object({
  title: z.string().trim().min(1, 'Event title is required').max(200),
  category: z.enum(categories),
  dueDate: z.string().min(4, 'Due date is required'),
  priority: z.enum(priorities).default('medium'),
  estimatedHours: z.coerce.number().min(0).max(200).default(2),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  completed: z.boolean().default(false),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const academicUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  category: z.enum(categories).optional(),
  dueDate: z.string().min(4).optional(),
  priority: z.enum(priorities).optional(),
  estimatedHours: z.coerce.number().min(0).max(200).optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  completed: z.boolean().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

module.exports = {
  academicCreateSchema,
  academicUpdateSchema,
  categories,
  priorities,
};

