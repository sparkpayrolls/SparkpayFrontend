import { Drawer } from 'antd';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { TimeProject, TimeProjectInput } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { TimeTrackingFrame } from '@/components/HrPage/hr-page.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { ProjectForm } from '@/components/TimeTracking/project-form.component';

const TimeTrackingPage: NextPage = () => {
  const enabled = isFeatureOn('timeTracking');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Employee', 'write']], administrator);
  const [projects, setProjects] = useState<TimeProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<TimeProject | 'new' | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setProjects(await $api.timeTracking.getProjects());
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch for this company is off
        setSwitchedOff(true);
        return;
      }
      setFailed(true);
      notifyError(error, 'Projects not loaded');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const save = async (input: TimeProjectInput) => {
    if (editing === 'new') {
      await $api.timeTracking.addProject(input);
    } else if (editing) {
      await $api.timeTracking.updateProject(editing.id, input);
    }
    setEditing(null);
    toast.success('Project saved');
    // for the order, and the spelling the server kept
    await load();
  };

  const setArchived = async (project: TimeProject, archived: boolean) => {
    setBusy(project.id);
    try {
      await $api.timeTracking.updateProject(project.id, { archived });
      toast.success(archived ? 'Project archived' : 'Project brought back');
      await load();
    } catch (error) {
      notifyError(error, 'Project not changed');
    } finally {
      setBusy('');
    }
  };

  const clients = Array.from(
    new Set(projects.map(({ client }) => client).filter(Boolean)),
  );
  const archivedCount = projects.filter(({ archived }) => archived).length;
  const shown = projects.filter(({ archived }) => showArchived || !archived);

  return (
    <DashboardLayout pageTitle="Time Tracking">
      <Head>
        <title>Time Tracking</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <TimeTrackingFrame
          tab="projects"
          action={
            canEdit && (
              <Button
                label="Add project"
                primary
                onClick={() => setEditing('new')}
              />
            )
          }
        >
          {archivedCount > 0 && (
            <label className="hr-check">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={() => setShowArchived(!showArchived)}
              />
              Show archived projects ({archivedCount})
            </label>
          )}
          <Drawer
            visible={!!editing}
            onClose={() => setEditing(null)}
            destroyOnClose
            placement="right"
            title={
              editing === 'new'
                ? 'Add a project'
                : editing && `Change ${editing.name}`
            }
          >
            {editing && (
              <ProjectForm
                project={editing === 'new' ? undefined : editing}
                clients={clients}
                onSave={save}
              />
            )}
          </Drawer>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Billable</th>
                  {canEdit && (
                    <th className="onboarding-table__action">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.map((project) => (
                  <tr key={project.id}>
                    <td>
                      {project.name}
                      {project.archived && ' (archived)'}
                      {project.client && (
                        <span className="onboarding-table__note">
                          {project.client}
                        </span>
                      )}
                    </td>
                    <td>{project.billable ? 'Yes' : 'No'}</td>
                    {canEdit && (
                      <td>
                        <div className="hr-row-actions">
                          <button
                            type="button"
                            className="onboarding-link"
                            aria-label={`Change ${project.name}`}
                            onClick={() => setEditing(project)}
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            className="onboarding-link"
                            aria-label={`${
                              project.archived ? 'Bring back' : 'Archive'
                            } ${project.name}`}
                            disabled={!!busy}
                            onClick={() =>
                              setArchived(project, !project.archived)
                            }
                          >
                            {project.archived ? 'Bring back' : 'Archive'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the projects." />
              <Button label="Try again" onClick={load} />
            </div>
          )}
          {!loading && !failed && shown.length === 0 && (
            <TableEmptyState
              text={
                archivedCount
                  ? 'All your projects are archived'
                  : 'No projects yet. Employees choose one when they track their time.'
              }
            />
          )}
        </TimeTrackingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimeTrackingPage, ['Employee', 'read']);
