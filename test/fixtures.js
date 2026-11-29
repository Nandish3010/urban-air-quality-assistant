'use strict';

const tip = { title: 't', action: 'a', impact: 'i' };

/** A valid advice object matching the response schema. */
const goodAdvice = {
  summary: 's',
  risk_level: 'High',
  impact_summary: 'x',
  daily_routines: [tip],
  indoor_hacks: [tip],
  alternatives: [{ instead_of: 'a', switch_to: 'b', impact: 'c' }],
};

/** A valid, normalised user input. */
const sampleInput = { city: 'Delhi', homeType: 'apartment', commute: 'car', household: '', health: '', notes: '' };

module.exports = { goodAdvice, sampleInput };
