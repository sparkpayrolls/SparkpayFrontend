import { HttpRepository } from '../repo/http.repo';
import { PersonalDetails, ProfileChange } from '../types';

/** What employees keep on their own profile, and ask to change (M06). */
export class ProfileModule extends HttpRepository {
  /** The server records that you looked. */
  async getPersonalDetails(employeeId: string) {
    const { data } = await this.get<PersonalDetails>(
      `/hr/personal-details/${employeeId}`,
    );

    return data;
  }

  async getChange(changeId: string) {
    const { data } = await this.get<ProfileChange>(
      `/hr/profile-changes/${changeId}`,
    );

    return data;
  }
}
