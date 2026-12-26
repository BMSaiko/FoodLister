import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSubmitGuardResult<TValues> {
  submit: (values: TValues, contentKey: string) => Promise<void>;
  isSubmitting: boolean;
  submissionId: string | null;
}

export function useSubmitGuard<TValues>(
  onSubmit: (values: TValues, submissionId: string) => Promise<unknown>,
): UseSubmitGuardResult<TValues> {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const submissionIdRef = useRef<string | null>(null);
  const contentKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const submit = useCallback(
    async (values: TValues, contentKey: string): Promise<void> => {
      if (inFlightRef.current) return;

      let id = submissionIdRef.current;
      if (contentKeyRef.current !== contentKey || !id) {
        contentKeyRef.current = contentKey;
        id = crypto.randomUUID();
        submissionIdRef.current = id;
        setSubmissionId(id);
      }

      inFlightRef.current = true;
      setIsSubmitting(true);

      try {
        await onSubmit(values, id);
        submissionIdRef.current = null;
        contentKeyRef.current = null;
        if (mountedRef.current) setSubmissionId(null);
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) setIsSubmitting(false);
      }
    },
    [onSubmit],
  );

  return { submit, isSubmitting, submissionId };
}