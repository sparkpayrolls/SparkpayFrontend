import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';

/**
 * Keeps one employee out of the staff directory and org chart (M11-01), such
 * as an executive. Not there while the company does not have the directory.
 */
export const DirectorySetting = ({ employeeId }: { employeeId: string }) => {
  const enabled = isFeatureOn('people');
  const administrator = useAppSelector((state) => state.administrator);
  const canChange = Util.canActivate([['Employee', 'write']], administrator);
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    setHidden(null);
    setError(null);
    if (enabled && employeeId) {
      $api.directory
        .getSetting(employeeId)
        .then((setting) => current && setHidden(setting.hidden))
        .catch(() => {
          // closed for this company, or gone: the rest of the page still works
        });
    }

    return () => {
      current = false;
    };
  }, [enabled, employeeId]);

  if (hidden === null) return null;

  const change = async () => {
    setError(null);
    setSaving(true);
    try {
      setHidden((await $api.directory.setHidden(employeeId, !hidden)).hidden);
    } catch (failure) {
      setError(failure);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-label="Staff directory" className="hr-section">
      <p role="status">
        {hidden
          ? 'Hidden from the staff directory and org chart. Colleagues cannot find this employee.'
          : 'Shown in the staff directory and org chart. Colleagues see the name, job title, team and location.'}
      </p>
      <FormError error={error} title="Directory setting not saved" />
      {canChange && (
        <Button
          label={hidden ? 'Show in the directory' : 'Hide from the directory'}
          onClick={change}
          disabled={saving}
          showSpinner={saving}
        />
      )}
    </section>
  );
};
