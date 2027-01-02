'use client';

import React, { useEffect, useRef, useState } from 'react';

const COMMIT_DELAY_MS = 300;

interface DraftInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'onBlur'> {
  value: string;
  onCommit: (text: string) => void;
  normalize?: (text: string) => string;
  ref?: React.Ref<HTMLInputElement>;
}

const identity = (text: string) => text;

export default function DraftInput({ value, onCommit, normalize = identity, ...props }: DraftInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [seen, setSeen] = useState(value);
  const [sent, setSent] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    commitRef.current = onCommit;
  });

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (value !== seen) {
    setSeen(value);
    if (value !== sent) setDraft(null);
  }

  const commit = (text: string) => {
    timer.current = null;
    setSent(normalize(text));
    commitRef.current(text);
  };

  return (
    <input
      {...props}
      value={draft ?? value}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => commit(text), COMMIT_DELAY_MS);
      }}
      onBlur={() => {
        if (!timer.current || draft === null) return;
        clearTimeout(timer.current);
        commit(draft);
      }}
    />
  );
}
