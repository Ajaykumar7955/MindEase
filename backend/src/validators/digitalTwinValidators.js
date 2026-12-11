const { z } = require('zod');

const simulationInputsSchema = z.object({
  sleepHours: z.coerce.number().min(3).max(12),
  studyHours: z.coerce.number().min(0).max(16),
  breakFrequency: z.coerce.number().min(0).max(6),
  physicalActivityMinutes: z.coerce.number().min(0).max(180),
  academicWorkloadLevel: z.coerce.number().min(1).max(10),
});

const saveScenarioSchema = z.object({
  name: z.string().trim().min(1, 'Scenario name is required').max(120),
  description: z.string().trim().max(500).nullable().optional(),
  inputs: simulationInputsSchema,
  isFavorite: z.boolean().optional(),
});

const compareScenariosSchema = z.object({
  scenarioIds: z.array(z.string().uuid()).min(1).max(4),
});

module.exports = {
  simulationInputsSchema,
  saveScenarioSchema,
  compareScenariosSchema,
};

