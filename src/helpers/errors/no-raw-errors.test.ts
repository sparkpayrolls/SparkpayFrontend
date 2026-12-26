import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
/** The one place that may show an error it was given: it translates it first. */
const HELPER = 'src/helpers/errors/notify-error.tsx';

const sourceFiles = (folder: string): string[] =>
  fs
    .readdirSync(path.join(ROOT, folder), { withFileTypes: true })
    .reduce((files, entry) => {
      const name = `${folder}/${entry.name}`;
      if (entry.isDirectory()) {
        return files.concat(
          entry.name === '_decomissioned_pages' ? [] : sourceFiles(name),
        );
      }
      const isSource =
        /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);

      return isSource ? files.concat(name) : files;
    }, [] as string[]);

/** Only words written in the code itself may go straight into a pop-up. */
const RAW_TOAST = /toast\s*\.error\(\s*(?![\s'"])/;

it('shows errors through notifyError or failForm, never as they arrive', () => {
  const files = ['src', 'pages'].reduce(
    (all, folder) => all.concat(sourceFiles(folder)),
    [] as string[],
  );
  expect(files.length).toBeGreaterThan(100);

  const raw = files.filter(
    (file) =>
      file !== HELPER &&
      RAW_TOAST.test(fs.readFileSync(path.join(ROOT, file), 'utf8')),
  );
  // fix: notifyError(error, 'Role not deleted') from src/helpers/errors
  expect(raw).toEqual([]);
});
