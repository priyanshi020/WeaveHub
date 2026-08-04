import { Fragment } from 'react';

/**
 * Renders the small subset of markdown the assistant actually emits: **bold**
 * for fabric names, and line breaks.
 *
 * A full markdown parser would be a dependency and an injection surface for no
 * gain — the server prompt constrains output to these two constructs, and
 * anything else is displayed as the literal text it is.
 */
export function AssistantMessage({ content = '' }) {
  const lines = String(content).split('\n');

  return (
    <>
      {lines.map((line, lineIndex) => (
        <Fragment key={lineIndex}>
          {lineIndex > 0 && <br />}
          {renderInline(line)}
        </Fragment>
      ))}
    </>
  );
}

/** Splits on **…** and wraps those runs in <strong>. */
function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export default AssistantMessage;
