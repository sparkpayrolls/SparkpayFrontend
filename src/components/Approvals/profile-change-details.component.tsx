import { useCallback, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { ProfileChange } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';

const FIELD_LABELS: Record<string, string> = {
  firstname: 'First name',
  lastname: 'Last name',
  phoneNumber: 'Phone number',
  taxId: 'Tax ID (TIN)',
  pensionId: 'Pension PIN (RSA)',
  pfa: 'Pension administrator (PFA)',
  nhfId: 'Housing fund (NHF)',
};

/** What an employee wants changed, beside what is on file now (M06-02). */
export const ProfileChangeDetails = ({ changeId }: { changeId: string }) => {
  const [change, setChange] = useState<ProfileChange | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setChange(await $api.profile.getChange(changeId));
    } catch (thrown) {
      setFailure(thrown);
    }
  }, [changeId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!change) {
    return (
      <div>
        <FormError error={failure} title="Changes not loaded" />
        {failure ? (
          <Button label="Try again" onClick={load} />
        ) : (
          <p role="status">Loading the changes</p>
        )}
      </div>
    );
  }

  return (
    <section aria-label="Changes">
      {change.status === 'pending' && (
        <p>Approving this updates the employee&rsquo;s record straight away.</p>
      )}
      {change.status === 'failed' && (
        <p role="alert">
          This was approved, but we could not update the employee&rsquo;s
          record. Please make the change on their page.
        </p>
      )}
      <dl>
        {change.changes.map(({ field, from, to }) => (
          <div key={field}>
            <dt>{FIELD_LABELS[field] ?? field}</dt>
            <dd>
              {to}
              <span className="onboarding-table__note">
                {from ? `Was ${from}` : 'Nothing on file before'}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
