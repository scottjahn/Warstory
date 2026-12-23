import { useState } from 'react';

interface Props {
  /** What the button says, and what the text is called when it has to be copied by hand. */
  label: string;
  name: string;
  text: () => string;
}

/** A button that copies a text. Where the browser does not let a page copy, it shows the text to copy by hand. */
export function CopyText({ label, name, text }: Props) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  if (shown !== null) return <textarea className="copy-text" aria-label={name} readOnly value={shown} onFocus={(e) => e.target.select()} />;
  return (
    <button
      type="button"
      onClick={async () => {
        const copy = text();
        try {
          await navigator.clipboard.writeText(copy);
          setCopied(true);
        } catch {
          setShown(copy);
        }
      }}
    >
      {copied ? 'Copied' : label}
    </button>
  );
}
