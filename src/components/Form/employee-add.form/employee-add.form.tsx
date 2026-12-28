import { FormikError } from '@/components/Shared/formik-error.component';
import { useState } from 'react';
import { Formik, FormikProps } from 'formik';
import { Util } from 'src/helpers/util';
import { singleEmployeeUploadValidationSchema } from 'src/helpers/validation';
import { Button } from '../../Button/Button.component';
import { InputV2 } from '../../Input/Input.component';
import { AddEmployee, IEmployeeAddForm } from '../../types';
import { $api } from 'src/api';
import { PayoutDetails } from '../../Employee/payout-details.component';

const sameEmail = (a?: string, b?: string) =>
  (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

const emailExists = (email: string) =>
  $api.employee.findEmployeeByEmail(email).then(
    () => true,
    () => false,
  );

export const EmployeeAddForm = (props: IEmployeeAddForm) => {
  const { initialValues, onSubmit, currency, country } = props;
  const isEditing =
    initialValues.firstname ||
    initialValues.lastname ||
    initialValues.email ||
    initialValues.salary;
  const [showPayoutDetails, setShowPayoutDetails] = useState(false);

  // Checked on saving. Checking on leaving the field switched the button off
  // just as it was clicked, so the first click did nothing.
  const save: typeof onSubmit = async (values, helpers) => {
    if (
      values.email &&
      !sameEmail(values.email, initialValues.email) &&
      (await emailExists(values.email))
    ) {
      helpers.setFieldError('email', 'Employee with email already exists.');
      return;
    }

    await onSubmit(values, helpers);
  };

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={singleEmployeeUploadValidationSchema}
      onSubmit={save}
    >
      {(props: FormikProps<AddEmployee>) => {
        const {
          handleChange,
          handleSubmit,
          handleBlur,
          values,
          errors,
          touched,
          isSubmitting,
          setTouched,
          setValues,
        } = props;

        return (
          <form
            onSubmit={handleSubmit}
            className="edit-details-form"
            autoComplete="off"
          >
            <div className="form__grid single-employee-upload-form__section">
              <div className="form__grid__col--6 padding-right-space-1">
                <InputV2
                  label="First Name"
                  placeholder="First Name"
                  name="firstname"
                  value={values.firstname}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={touched.firstname && errors.firstname}
                />
              </div>

              <div className="form__grid__col--6 padding-left-space-1">
                <InputV2
                  label="Last Name"
                  placeholder="Last Name"
                  name="lastname"
                  value={values.lastname}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={touched.lastname && errors.lastname}
                />
              </div>
            </div>

            <div className="single-employee-upload-form__section">
              <InputV2
                type="number"
                label={`Salary Amount (${currency})`}
                placeholder={`Salary Amount (${currency})`}
                name="salary"
                value={values.salary}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.salary && errors.salary}
                transformValue={(val) => {
                  const valTransformed = +`${val}`.replace(/[^0-9.]/gi, '');
                  if (isNaN(valTransformed) || val === '') return '';

                  return `${currency} ${valTransformed.toLocaleString()}`;
                }}
              />

              {!showPayoutDetails && (
                <button
                  className="single-employee-upload-form__linklike-button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowPayoutDetails(true);
                  }}
                >
                  Set payment information
                </button>
              )}
            </div>

            <div className="single-employee-upload-form__section">
              <InputV2
                type="number"
                label={`Yearly Rent Amount (${currency})`}
                placeholder={`Yearly Rent Amount (${currency})`}
                name="yearlyRentAmount"
                value={values.yearlyRentAmount}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.yearlyRentAmount && errors.yearlyRentAmount}
                transformValue={(val) => {
                  const valTransformed = +`${val}`.replace(/[^0-9.]/gi, '');
                  if (isNaN(valTransformed) || val === '') return '';

                  return `${currency} ${valTransformed.toLocaleString()}`;
                }}
              />
            </div>

            {showPayoutDetails && (
              <div className="single-employee-upload-form__payout-details">
                <PayoutDetails
                  setTouched={setTouched}
                  setValues={setValues}
                  touched={touched}
                  errors={errors}
                  values={values}
                  country={country}
                />
              </div>
            )}

            <div className="single-employee-upload-form__section">
              <InputV2
                type="email"
                label="Email Address"
                placeholder="Email Address"
                name="email"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.email && errors.email}
              />
            </div>

            <div className="single-employee-upload-form__section">
              <InputV2
                type="tel"
                label="Phone Number"
                placeholder="Phone Number"
                name="phoneNumber"
                value={values.phoneNumber}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.phoneNumber && errors.phoneNumber}
              />
            </div>

            <FormikError />
            <div className="form__submit-button">
              <Button
                type="submit"
                label={isEditing ? 'Save Details' : 'Save Employee'}
                className="form__submit-button form__submit-button--full-width"
                primary
                disabled={
                  isSubmitting || Util.deepEquals(values, initialValues)
                }
                showSpinner={isSubmitting}
              />
            </div>
          </form>
        );
      }}
    </Formik>
  );
};
