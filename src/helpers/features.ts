import { config } from './config';
import { savedLook } from './saved-look';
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
  | 'leave'
  | 'speakUp'
  | 'staffView'
  | 'onboarding'
  | 'profiles'
  | 'exits'
  | 'timeTracking'
  | 'claims'
  | 'people'
  | 'staffLoans'
  | 'sharedLogin'
  | 'newLook'
  | 'lookTabs'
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
    case 'leave':
      return config().featureLeave;
    case 'speakUp':
      return config().featureSpeakUp;
    case 'staffView':
      return config().featureStaffView;
    case 'onboarding':
      return config().featureOnboarding;
    case 'profiles':
      return config().featureProfiles;
    case 'exits':
      return config().featureExits;
    case 'timeTracking':
      return config().featureTimeTracking;
    case 'claims':
      return config().featureClaims;
    case 'people':
      return config().featurePeople;
    case 'staffLoans':
      return config().featureStaffLoans;
    case 'sharedLogin':
      return config().featureSharedLogin && !!employeeAppUrl();
    case 'newLook': {
      // the tabs win over the switch once someone has picked a look
      const picked = config().featureLookTabs ? savedLook() : null;

      return picked ? picked === 'modern' : config().featureNewLook;
    }
    case 'lookTabs':
      return config().featureLookTabs;
    case 'darkTheme':
      return config().featureDarkTheme;
    default:
      return false;
  }
};
