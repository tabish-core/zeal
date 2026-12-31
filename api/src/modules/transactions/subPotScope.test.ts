import { describe, expect, it } from 'vitest';

import { isSubPotCompatible, type SubPotScope } from './subPotScope.js';

const scope: SubPotScope = { month: '2025-06', bucket: 'needs' };

describe('isSubPotCompatible', () => {
  it('accepts the same budget month and bucket', () => {
    expect(isSubPotCompatible(scope, '2025-06', 'needs')).toBe(true);
  });

  it('rejects a different month', () => {
    expect(isSubPotCompatible(scope, '2025-07', 'needs')).toBe(false);
  });

  it('rejects a different bucket', () => {
    expect(isSubPotCompatible(scope, '2025-06', 'wants')).toBe(false);
  });

  it('rejects an unassigned bucket', () => {
    expect(isSubPotCompatible(scope, '2025-06', null)).toBe(false);
  });
});