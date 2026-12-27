import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { ContactPerson, PersonalDetails } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { SingleDetail } from './single-detail.component';

const contactLine = ({ name, relationship, phone }: ContactPerson) =>
  `${name} (${relationship}), ${phone}`;

/**
 * Who to call for an employee, as they filled it in themselves (M06-01).
 * Loaded only when asked for, as the server records every look.
 */
export const PersonalDetailsSection = ({
  employeeId,
}: {
  employeeId: string;
}) => {
  const [details, setDetails] = useState<PersonalDetails | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => setDetails(null), [employeeId]);

  if (!isFeatureOn('profiles')) return null;

  const show = async () => {
    setError(null);
    setLoading(true);
    try {
      setDetails(await $api.profile.getPersonalDetails(employeeId));
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  };

  if (!details) {
    return (
      <section aria-label="Emergency contact and next of kin">
        <p>
          The employee&rsquo;s address, emergency contact and next of kin. We
          keep a record of who looks at them.
        </p>
        <FormError error={error} title="Personal details not loaded" />
        <Button
          label="Show personal details"
          onClick={show}
          disabled={loading}
          showSpinner={loading}
        />
      </section>
    );
  }

  return (
    <section
      aria-label="Emergency contact and next of kin"
      className="employee-details__employee-settings-flex"
    >
      <SingleDetail
        title="Emergency contact"
        details={
          details.emergencyContact
            ? contactLine(details.emergencyContact)
            : 'Not added yet'
        }
      />
      <SingleDetail
        title="Next of kin"
        details={
          details.nextOfKin.map(contactLine).join('; ') || 'Not added yet'
        }
      />
      <SingleDetail
        title="Home address"
        details={details.address || 'Not added yet'}
      />
    </section>
  );
};
