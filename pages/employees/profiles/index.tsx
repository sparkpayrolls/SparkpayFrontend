import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { notifyLoadError } from 'src/helpers/errors/notify-error';
import { EmploymentProfile, PaginationMeta } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { EmploymentProfileModal } from '@/components/EmploymentProfile/employment-profile-modal.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  employmentTypeLabel,
  personName,
} from '@/components/EmploymentProfile/employment-profile.helpers';

const EmploymentProfilesPage: NextPage = () => {
  const enabled = isFeatureOn('employmentProfiles');
  const [profiles, setProfiles] = useState<EmploymentProfile[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useState<Record<string, unknown>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await $api.employmentProfile.getProfiles(params);
      setProfiles(res.data);
      setMeta(res.meta);
    } catch (error) {
      notifyLoadError(error, 'Employment details not loaded');
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const openModal = (profile?: EmploymentProfile) =>
    NiceModal.show(EmploymentProfileModal, { profile }).then(load);

  return (
    <DashboardLayout pageTitle="Employment details">
      <Head>
        <title>Employment details</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div className="employment-profiles">
          <TableLayout
            title="Employment details"
            searchPlaceholder="Search by name"
            onSearch={(search) => setParams((p) => ({ ...p, search, page: 1 }))}
            buttons={[
              {
                label: 'Import from file',
                href: '/employees/profiles/import',
              },
              {
                label: 'Add details',
                primary: true,
                action: () => openModal(),
              },
            ]}
          >
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Job title</th>
                  <th>Department</th>
                  <th>Line manager</th>
                  <th>Location</th>
                  <th>Start date</th>
                  <th>Type</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {profiles.map((profile) => (
                  <tr key={profile.id}>
                    <td>{personName(profile.employee)}</td>
                    <td>{profile.jobTitle}</td>
                    <td>{profile.department}</td>
                    <td>{personName(profile.manager)}</td>
                    <td>{profile.location}</td>
                    <td>{profile.startDate}</td>
                    <td>{employmentTypeLabel(profile.employmentType)}</td>
                    <td>
                      <button type="button" onClick={() => openModal(profile)}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && profiles.length === 0 && (
            <TableEmptyState text="Add job titles, departments and line managers, or import them from a file." />
          )}
          <Pagination
            noun="employees"
            nounOne="employee"
            meta={meta}
            refresh={(page) => setParams((p) => ({ ...p, ...page }))}
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(EmploymentProfilesPage, ['Employee', 'read']);
