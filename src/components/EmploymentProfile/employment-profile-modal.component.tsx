import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { EmploymentProfile, Gender } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { Select } from '../Input/select.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { EmployeeSelect } from './employee-select.component';
import {
  EMPLOYMENT_TYPE_OPTIONS,
  EmploymentProfileFormValues,
  isStaffNumberClash,
  knownStaffNumber,
  personName,
  STAFF_NUMBER_MAX,
  staffNumberPayload,
  toProfilePayload,
} from './employment-profile.helpers';
import { Dropdown } from '@/components/Controls';

type IEmploymentProfileModal = {
  /** Edit this profile; leave out to add a new one. */
  profile?: EmploymentProfile;
};

const SAFE_MESSAGE = 'We could not save the details. Please try again.';
const STAFF_NUMBER_ID = 'profile_staff_number';
const STAFF_ERROR_ID = 'profile_staff_number_error';

/** Adds or edits one employee's job title, department, manager and more. */
export const EmploymentProfileModal = NiceModal.create<IEmploymentProfileModal>(
  ({ profile }) => (
    <ModalLayout
      title={profile ? 'Edit employment details' : 'Add employment details'}
    >
      {(modal) => (
        <EmploymentProfileForm
          profile={profile}
          onDone={(saved) => {
            modal.resolve(saved);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

export const EmploymentProfileForm = ({
  profile,
  onDone,
}: {
  profile?: EmploymentProfile;
  // eslint-disable-next-line no-unused-vars
  onDone(saved: EmploymentProfile): void;
}) => {
  const [employeeId, setEmployeeId] = useState(profile?.employee.id || '');
  const [values, setValues] = useState<EmploymentProfileFormValues>({
    jobTitle: profile?.jobTitle || '',
    department: profile?.department || '',
    managerEmployeeId: profile?.manager?.id || '',
    location: profile?.location || '',
    startDate: profile?.startDate || '',
    employmentType: profile?.employmentType || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // M04-07: the list leaves gender out, so it is read from the one profile.
  // Until it is known it is not sent, so nothing is cleared by accident.
  const [gender, setGender] = useState<Gender | '' | undefined>(
    profile ? undefined : '',
  );
  // M06-11: the same for the staff number. An older server never sends it,
  // so the box stays hidden and nothing is sent for it.
  const [staffNumber, setStaffNumber] = useState<string | undefined>(
    profile ? knownStaffNumber(profile) : '',
  );
  const [loaded, setLoaded] = useState(!profile);
  // the server's own message when the staff number is taken, shown by its box
  const [staffError, setStaffError] = useState('');

  useEffect(() => {
    if (staffError) document.getElementById(STAFF_NUMBER_ID)?.focus();
  }, [staffError]);

  useEffect(() => {
    if (!profile) return undefined;
    let current = true;
    $api.employmentProfile
      .getProfile(profile.id)
      .then((one) => {
        if (!current) return;
        setGender(one.gender || '');
        setStaffNumber((typed) => typed ?? knownStaffNumber(one));
        setLoaded(true);
      })
      .catch(() => {
        // the rest of the form still works; gender stays as it is
      });

    return () => {
      current = false;
    };
  }, [profile]);

  const set =
    (field: keyof EmploymentProfileFormValues) => (value: string) =>
      setValues((current) => ({ ...current, [field]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile && !employeeId) {
      setError('Choose an employee.');
      return;
    }
    setError('');
    setStaffError('');
    setSaving(true);
    try {
      const payload = {
        ...toProfilePayload(values),
        ...(gender === undefined ? {} : { gender: gender || null }),
        ...staffNumberPayload(staffNumber, Boolean(profile)),
      };
      const saved = profile
        ? await $api.employmentProfile.updateProfile(profile.id, payload)
        : await $api.employmentProfile.createProfile(employeeId, {
            ...payload,
            // nothing to remove on a new profile
            managerEmployeeId: payload.managerEmployeeId || undefined,
            gender: gender || undefined,
          });
      toast.success('Employment details saved');
      onDone(saved);
    } catch (err) {
      const httpError = err as HttpError;
      // 400, 404 and 409 carry a plain message written for the employer
      if (isStaffNumberClash(httpError)) {
        setStaffError(httpError.message);
        return;
      }
      const known = [400, 404, 409].includes(httpError.status);
      setError(known ? httpError.message : SAFE_MESSAGE);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="employment-profile-form" onSubmit={onSubmit}>
      {profile ? (
        <InputV2
          label="Employee"
          id="profile_employee"
          labelFor="profile_employee"
          value={personName(profile.employee)}
          disabled
        />
      ) : (
        <EmployeeSelect
          label="Employee"
          value={employeeId}
          onChange={setEmployeeId}
        />
      )}
      <InputV2
        label="Job title"
        id="profile_job_title"
        labelFor="profile_job_title"
        maxLength={100}
        value={values.jobTitle}
        onChange={(e) => set('jobTitle')(e.target.value)}
      />
      <InputV2
        label="Department"
        id="profile_department"
        labelFor="profile_department"
        maxLength={100}
        value={values.department}
        onChange={(e) => set('department')(e.target.value)}
      />
      {staffNumber !== undefined || !loaded ? (
        <div>
          <InputV2
            label="Staff number (optional)"
            id={STAFF_NUMBER_ID}
            labelFor={STAFF_NUMBER_ID}
            maxLength={STAFF_NUMBER_MAX}
            value={staffNumber || ''}
            disabled={staffNumber === undefined}
            error={!!staffError}
            aria-invalid={staffError ? true : undefined}
            aria-describedby={staffError ? STAFF_ERROR_ID : undefined}
            onChange={(e) => {
              setStaffError('');
              setStaffNumber(e.target.value);
            }}
          />
          {staffError && (
            <p
              id={STAFF_ERROR_ID}
              className="input-v2--error__error text__text-sm text__danger"
            >
              {staffError}
            </p>
          )}
        </div>
      ) : null}
      <EmployeeSelect
        label="Line manager"
        allowClear
        placeholder="No line manager"
        value={values.managerEmployeeId}
        initialOption={
          profile?.manager
            ? { id: profile.manager.id, name: personName(profile.manager) }
            : null
        }
        onChange={set('managerEmployeeId')}
      />
      <InputV2
        label="Location"
        id="profile_location"
        labelFor="profile_location"
        maxLength={100}
        value={values.location}
        onChange={(e) => set('location')(e.target.value)}
      />
      <InputV2
        label="Start date"
        id="profile_start_date"
        labelFor="profile_start_date"
        type="date"
        value={values.startDate}
        onChange={(e) => set('startDate')(e.target.value)}
      />
      <Select<string>
        label="Employment type"
        placeholder="Choose a type"
        value={values.employmentType || undefined}
        onChange={(value) => set('employmentType')(value as string)}
      >
        {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
          <Select.Option key={option.value} value={option.value}>
            {option.label}
          </Select.Option>
        ))}
      </Select>
      <div className="leave__field">
        <Dropdown<Gender | ''>
          label="Gender"
          size="form"
          value={gender || ''}
          disabled={gender === undefined}
          hint="Only HR and the employee see this. Leave policies for women or men only use it."
          options={[
            { value: '', label: 'Not set' },
            { value: 'female', label: 'Female' },
            { value: 'male', label: 'Male' },
          ]}
          onChange={(next) => setGender(next)}
        />
      </div>
      {error && (
        <p className="text__text-sm text__danger" role="alert">
          {error}
        </p>
      )}
      <Button
        label="Save"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
