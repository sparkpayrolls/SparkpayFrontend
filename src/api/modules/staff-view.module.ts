import { HttpRepository } from '../repo/http.repo';
import { FeatureAudience, StaffFeature } from '../types';

/** Which staff see each HR feature in the employee app (L-05). */
export class StaffViewModule extends HttpRepository {
  /** Only what is open for this company. */
  async getFeatures() {
    return (await this.get<StaffFeature[]>('/hr/feature-audiences')).data;
  }

  async setAudience(
    feature: string,
    audience: FeatureAudience,
    groupIds: string[],
  ) {
    const { data } = await this.put<StaffFeature>(
      `/hr/feature-audiences/${feature}`,
      audience === 'groups' ? { audience, groupIds } : { audience },
    );

    return data;
  }
}
