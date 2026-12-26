import React, { useEffect } from 'react';
import NiceModal, { NiceModalHandler } from '@ebay/nice-modal-react';
import { ModalLayout } from './ModalLayout.component';
import { FormikHelpers, FormikProps, Formik } from 'formik';
import { InputV2 } from '../Input/Input.component';
import { Button } from '../Button/Button.component';
import { createOrganizationValidationSchema } from 'src/helpers/validation';
import { CreateOrganization } from '../types';
import { failForm } from 'src/helpers/errors/fail-form';
import { $api } from 'src/api';
import { getCountries } from 'src/redux/slices/countries/countries.slice';
import { useAppDispatch, useAppSelector } from 'src/redux/hooks';
import { Select } from '../Input/select.component';
import { IF } from '../Misc/if.component';
import { FormikError } from '../Shared/formik-error.component';

export const CreateOrgnizationModal = NiceModal.create(() => {
  return (
    <ModalLayout title="Create Organisation">
      {(modal) => {
        return <CreateOrganizationForm modal={modal} />;
      }}
    </ModalLayout>
  );
});

const CreateOrganizationForm = ({ modal }: { modal: NiceModalHandler }) => {
  const dispatch = useAppDispatch();
  const { countries, companies, user } = useAppSelector((state) => state);

  const initialValues = {
    name: '',
    country: '',
    email: '',
    phonenumber: '',
  };

  if (countries.length === 1) {
    const [country] = countries;

    initialValues.country = country.id;
  }

  if (!companies.length) {
    initialValues.email = user?.email ?? '';
    initialValues.phonenumber = user?.phonenumber ?? '';
  }

  useEffect(() => {
    getCountries(dispatch);
  }, [dispatch]);

  const handleSubmit = async (
    values: CreateOrganization,
    helpers: FormikHelpers<CreateOrganization>,
  ) => {
    const toast = (await import('react-toastify')).toast;
    try {
      helpers.setSubmitting(true);
      helpers.setStatus(undefined);
      const company = await $api.company.createCompany(values);
      toast.success('Organization created successfully');
      modal.resolve(company);
      setTimeout(modal.hide, 10);
    } catch (error) {
      failForm(error, 'Organisation not created', values, helpers);
    } finally {
      helpers.setSubmitting(false);
    }
  };

  return (
    <Formik
      key={JSON.stringify(initialValues)}
      initialValues={initialValues}
      validationSchema={createOrganizationValidationSchema}
      onSubmit={handleSubmit}
    >
      {(props: FormikProps<CreateOrganization>) => {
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
            className="create-organization-form"
            autoComplete="off"
          >
            <div className="create-organization-form__section">
              <InputV2
                type="text"
                label="Company Name"
                placeholder="Company Name"
                name="name"
                value={values.name}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.name && errors.name}
              />
            </div>

            <div className="create-organization-form__section">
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

            <div className="create-organization-form__section">
              <InputV2
                type="tel"
                label="Phone No."
                placeholder="Phone No."
                name="phonenumber"
                value={values.phonenumber}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.phonenumber && errors.phonenumber}
              />
            </div>

            <IF condition={countries.length > 1}>
              <div className="create-organization-form__section">
                <Select
                  label="Country"
                  onBlur={() => setTouched({ ...touched, country: true }, true)}
                  onChange={(val: string) =>
                    setValues({ ...values, country: val }, true)
                  }
                  optionFilterProp="children"
                  placeholder="Select Country"
                  showSearch
                  disabled={!countries.length}
                  loading={!countries.length}
                  error={(touched.country && errors.country) || ''}
                >
                  {countries.map((country) => {
                    const { Option } = Select;

                    return (
                      <Option value={country.id} key={country.id}>
                        {country.name}
                      </Option>
                    );
                  })}
                </Select>
              </div>
            </IF>

            <FormikError />
            <div className="form__submit-button">
              <Button
                type="submit"
                label="Create Organisation"
                className="form__submit-button form__submit-button--full-width"
                primary
                disabled={isSubmitting || !countries.length}
                showSpinner={isSubmitting || !countries.length}
              />
            </div>
          </form>
        );
      }}
    </Formik>
  );
};
