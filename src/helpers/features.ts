import { config } from './config';
import { savedLook } from './saved-look';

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
  | 'timeTracking'
  | 'newLook'
  | 'lookTabs';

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
    case 'timeTracking':
      return config().featureTimeTracking;
    case 'newLook': {
      // the tabs win over the switch once someone has picked a look
      const picked = config().featureLookTabs ? savedLook() : null;

      return picked ? picked === 'modern' : config().featureNewLook;
    }
    case 'lookTabs':
      return config().featureLookTabs;
    default:
      return false;
  }
};
