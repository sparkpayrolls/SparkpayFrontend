import { config } from './config';
import { employeeAppUrl } from './shared-login';

/**
 * Website features that ship switched off. A stand-in until per-company
 * feature switches (F-02) are merged: then read the company's switches here
 * instead, and every caller keeps working.
 */
export type WebsiteFeature =
  | 'employmentProfiles'
  | 'approvals'
  | 'documents'
  | 'askHr'
  | 'speakUp'
  | 'onboarding'
  | 'timeTracking'
  | 'sharedLogin'
  | 'newLook'
  | 'darkTheme';

export const isFeatureOn = (feature: WebsiteFeature): boolean => {
  switch (feature) {
    case 'employmentProfiles':
      return config().featureEmploymentProfiles;
    case 'approvals':
      return config().featureApprovals;
    case 'documents':
      return config().featureDocuments;
    case 'askHr':
      return config().featureAskHr;
    case 'speakUp':
      return config().featureSpeakUp;
    case 'onboarding':
      return config().featureOnboarding;
    case 'timeTracking':
      return config().featureTimeTracking;
    case 'sharedLogin':
      return config().featureSharedLogin && !!employeeAppUrl();
    case 'newLook':
      return config().featureNewLook;
    case 'darkTheme':
      return config().featureDarkTheme;
    default:
      return false;
  }
};
