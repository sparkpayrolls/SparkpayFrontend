import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { ContactPerson, PersonalDetails } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import {
  educationRows,
  NOT_ADDED,
  personalRows,
} from './personal-details.helpers';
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
      <section aria-label="Personal details">
        <p>
          The employee&rsquo;s address, emergency contact, next of kin and other
          personal details. We keep a record of who looks at them.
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

  const groups = [personalRows(details), educationRows(details)].filter(
    (rows) => rows.length > 0,
  );

  return (
    <section
      aria-label="Personal details"
      className="employee-details__personal"
    >
      <div className="employee-details__employee-settings-flex">
        <SingleDetail
          title="Emergency contact"
          details={
            details.emergencyContact
              ? contactLine(details.emergencyContact)
              : NOT_ADDED
          }
        />
        <SingleDetail
          title="Next of kin"
          details={
            details.nextOfKin.map(contactLine).join('; ') || NOT_ADDED
          }
        />
        <SingleDetail
          title="Home address"
          details={details.address || NOT_ADDED}
        />
      </div>
      {groups.map((rows) => (
        <div
          key={rows[0].title}
          className="employee-details__employee-settings-flex"
        >
          {rows.map((row) => (
            <SingleDetail
              key={row.title}
              title={row.title}
              details={row.value}
              wide={row.wide}
            />
          ))}
        </div>
      ))}
    </section>
  );
};
