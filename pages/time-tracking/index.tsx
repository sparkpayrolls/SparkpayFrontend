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
    <DashboardLayout pageTitle="Time tracking">
      <Head>
        <title>Time tracking</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <div className="ask-hr">
          <p>
            Employees choose one of these projects when they track their time.
          </p>
          <div className="ask-hr__filters">
            {canEdit && (
              <Button
                label="Add project"
                primary
                onClick={() => setEditing('new')}
              />
            )}
            <Button
              label="Live view and reports"
              element="a"
              href="/time-tracking/reports"
            />
            <Button
              label="Weekly timesheets"
              element="a"
              href="/time-tracking/timesheets"
            />
            <Button
              label="Settings"
              element="a"
              href="/time-tracking/settings"
            />
            {archivedCount > 0 && (
              <label className="ask-hr__choice">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={() => setShowArchived(!showArchived)}
                />
                Show archived projects ({archivedCount})
              </label>
            )}
          </div>
          {editing && (
            <ProjectForm
              key={editing === 'new' ? 'new' : editing.id}
              project={editing === 'new' ? undefined : editing}
              clients={clients}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          )}
          <TableLayout title="Projects">
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Client</th>
                  <th>Billable</th>
                  {canEdit && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((project) => (
                  <tr key={project.id}>
                    <td>
                      {project.name}
                      {project.archived && ' (archived)'}
                    </td>
                    <td>{project.client || 'None'}</td>
                    <td>{project.billable ? 'Yes' : 'No'}</td>
                    {canEdit && (
                      <td>
                        <div className="flex gap-2">
                          <Button
                            label="Change"
                            aria-label={`Change ${project.name}`}
                            onClick={() => setEditing(project)}
                          />
                          <Button
                            label={project.archived ? 'Bring back' : 'Archive'}
                            aria-label={`${
                              project.archived ? 'Bring back' : 'Archive'
                            } ${project.name}`}
                            disabled={!!busy}
                            onClick={() =>
                              setArchived(project, !project.archived)
                            }
                          />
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
                  ? 'All your projects are archived.'
                  : 'You have no projects yet.'
              }
            />
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimeTrackingPage, ['Employee', 'read']);
