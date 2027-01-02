import { describe, expect, it } from 'vitest';

import { resolveAuthRedirect } from './resolveAuthRedirect';

describe('guest calculator access', () => {
  it('allows the calculator without an account or completed onboarding', () => {
    expect(resolveAuthRedirect('unauthenticated', false, false, 'calculator', undefined)).toBeNull();
  });

  it.each(['(auth)', 'welcome'])('keeps %s accessible to guests', (segment) => {
    expect(resolveAuthRedirect('unauthenticated', false, false, segment, undefined)).toBeNull();
  });

  it.each([undefined, 'budget', 'activity', 'goals', 'debts', 'settings', 'onboarding'])(
    'requires sign-in for the protected route %s',
    (segment) => {
      expect(resolveAuthRedirect('unauthenticated', false, false, segment, undefined)).toBe('/sign-in');
    },
  );

  it('waits for authentication bootstrap before redirecting', () => {
    expect(resolveAuthRedirect('loading', false, false, 'calculator', undefined)).toBeNull();
  });

  it('preserves onboarding for signed-in accounts', () => {
    expect(resolveAuthRedirect('authenticated', false, false, 'calculator', undefined)).toBe('/onboarding');
    expect(resolveAuthRedirect('authenticated', true, false, 'calculator', undefined)).toBeNull();
  });

  it('leaves password recovery routing to the recovery guard', () => {
    expect(resolveAuthRedirect('authenticated', false, true, 'calculator', undefined)).toBeNull();
  });
});
