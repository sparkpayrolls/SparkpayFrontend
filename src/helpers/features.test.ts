import { config } from './config';
import { isFeatureOn } from './features';

describe('isFeatureOn (F-03 stand-in for F-02 feature switches)', () => {
  afterEach(() => config.setEnv({}));

  it('is off when nothing is set', () => {
    config.setEnv({});
    expect(isFeatureOn('employmentProfiles')).toBe(false);
  });

  it('switches documents on its own', () => {
    config.setEnv({});
    expect(isFeatureOn('documents')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true' });
    expect(isFeatureOn('documents')).toBe(true);
    expect(isFeatureOn('employmentProfiles')).toBe(false);
  });

  it('switches Ask HR on its own', () => {
    config.setEnv({});
    expect(isFeatureOn('askHr')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_ASK_HR: 'true' });
    expect(isFeatureOn('askHr')).toBe(true);

    expect(isFeatureOn('speakUp')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true' });
    expect(isFeatureOn('speakUp')).toBe(true);
    expect(isFeatureOn('askHr')).toBe(false);

    expect(isFeatureOn('onboarding')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_ONBOARDING: 'true' });
    expect(isFeatureOn('onboarding')).toBe(true);

    expect(isFeatureOn('timeTracking')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true' });
    expect(isFeatureOn('timeTracking')).toBe(true);
    expect(isFeatureOn('approvals')).toBe(false);

    expect(isFeatureOn('staffLoans')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_STAFF_LOANS: 'true' });
    expect(isFeatureOn('staffLoans')).toBe(true);
  });

  it('switches claims on its own', () => {
    config.setEnv({});
    expect(isFeatureOn('claims')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_CLAIMS: 'true' });
    expect(isFeatureOn('claims')).toBe(true);
  });

  it('switches leave on its own', () => {
    config.setEnv({});
    expect(isFeatureOn('leave')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
    expect(isFeatureOn('leave')).toBe(true);
    expect(isFeatureOn('askHr')).toBe(false);
  });

  it('is off for anything but "true"', () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_EMPLOYMENT_PROFILES: 'yes' });
    expect(isFeatureOn('employmentProfiles')).toBe(false);
  });

  it('is on when set to "true"', () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_EMPLOYMENT_PROFILES: 'true' });
    expect(isFeatureOn('employmentProfiles')).toBe(true);
  });

  it('keeps approvals off unless set to "true"', () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_APPROVALS: 'yes' });
    expect(isFeatureOn('approvals')).toBe(false);
    config.setEnv({ NEXT_PUBLIC_FEATURE_APPROVALS: 'true' });
    expect(isFeatureOn('approvals')).toBe(true);
    expect(isFeatureOn('employmentProfiles')).toBe(false);
  });
});
