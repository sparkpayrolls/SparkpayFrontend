import { ReactNode } from 'react';
import { ExitTask } from 'src/api/types';
import {
  OnboardingCard,
  StepsDone,
} from '../Onboarding/onboarding-frame.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { countDone, doneWords, dueWords, TASK_CHIP } from './exit.helpers';

const ownerWords = ({ mine, owner }: ExitTask) => {
  if (mine) return 'You';

  return owner.kind === 'manager'
    ? `${owner.name} (line manager)`
    : owner.name;
};

/** Who and when. Closed access says who closed it, and the time. */
const metaWords = (task: ExitTask) =>
  task.kind === 'access' && task.doneAt
    ? `Closed by ${task.mine ? 'you' : task.owner.name} · ${doneWords(
        task.doneAt,
      )}`
    : `${ownerWords(task)} · Due ${dueWords(task)}`;

type ITasksCard = {
  title: string;
  note: string;
  tasks: ExitTask[];
  // eslint-disable-next-line no-unused-vars
  actions(task: ExitTask): ReactNode;
};

/** The steps of one exit, or the access to close. Nothing when empty. */
export const TasksCard = ({ title, note, tasks, actions }: ITasksCard) => {
  if (!tasks.length) return null;

  return (
    <OnboardingCard
      title={title}
      note={note}
      aside={<StepsDone {...countDone(tasks)} />}
    >
      <ul className="onboarding-rows">
        {tasks.map((task) => (
          <li key={task.id} className="onboarding-row">
            <div className="onboarding-row__main">
              <strong>{task.title}</strong>
              <span className="onboarding-row__meta">{metaWords(task)}</span>
              {task.note && (
                <span className="onboarding-row__meta">{task.note}</span>
              )}
            </div>
            <StatusChip {...TASK_CHIP[task.state]} />
            <div className="onboarding-row__action">{actions(task)}</div>
          </li>
        ))}
      </ul>
    </OnboardingCard>
  );
};
