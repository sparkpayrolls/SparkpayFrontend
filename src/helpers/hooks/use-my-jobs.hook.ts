import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Workspaces } from 'src/api/types';
import { isFeatureOn } from '../features';

type Jobs = Workspaces['employee'];

// every page has its own layout, so ask once for each person, not each page
let asked: { user: string; jobs: Promise<Jobs> } | undefined;

const getJobs = (user: string) => {
  if (asked?.user !== user) {
    const jobs = $api.session.getWorkspaces().then(({ employee }) => employee);
    asked = { user, jobs };
    jobs.catch(() => {
      asked = undefined;
    });
  }
  return (asked as { jobs: Promise<Jobs> }).jobs;
};

/** The jobs this person holds, for the "My pay and leave" menu item. */
export const useMyJobs = (user?: string): Jobs => {
  const [jobs, setJobs] = useState<Jobs>([]);
  const on = isFeatureOn('sharedLogin');

  useEffect(() => {
    if (!on || !user) return;

    let current = true;
    getJobs(user)
      .then((mine) => current && setJobs(mine))
      .catch(() => {
        // the menu item stays hidden
      });

    return () => {
      current = false;
    };
  }, [on, user]);

  return jobs;
};
