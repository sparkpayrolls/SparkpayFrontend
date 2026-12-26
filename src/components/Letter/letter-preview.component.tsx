import { LetterContent } from 'src/api/types';

type Line = LetterContent['blocks'][number]['lines'][number];

const Runs = ({ line = [] }: { line?: Line }) => (
  <>
    {line.map((run, index) => {
      const className = run.missing ? 'letter-preview__missing' : undefined;

      return run.bold ? (
        <strong key={index} className={className}>
          {run.text}
        </strong>
      ) : (
        <span key={index} className={className}>
          {run.text}
        </span>
      );
    })}
  </>
);

/** The letter with its fields filled in, as a white page. Text only. */
export const LetterPreview = ({ content }: { content: LetterContent }) => (
  <article className="letter-preview" aria-label="Letter preview">
    {content.blocks.map((block, index) => {
      if (block.type === 'heading') {
        return (
          <h3 key={index}>
            <Runs line={block.lines[0]} />
          </h3>
        );
      }
      if (block.type === 'list') {
        return (
          <ul key={index}>
            {block.lines.map((line, item) => (
              <li key={item}>
                <Runs line={line} />
              </li>
            ))}
          </ul>
        );
      }

      return (
        <p key={index}>
          <Runs line={block.lines[0]} />
        </p>
      );
    })}
  </article>
);
