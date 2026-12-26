export type CsvFile = { filename: string; csv: string };

/** Hands a file the API made to the browser to save. */
export const saveCsv = ({ filename, csv }: CsvFile) => {
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};
