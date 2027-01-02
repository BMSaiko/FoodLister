'use client';

import { useRef, type PointerEvent } from 'react';

interface PressPreviewOptions<TVariables> {
  preview: (variables: TVariables) => void;
  cancelPreview: () => void;
  commit: (variables: TVariables) => void;
}

export function usePressPreview<TVariables>({ preview, cancelPreview, commit }: PressPreviewOptions<TVariables>) {
  const pressRef = useRef<TVariables | null>(null);

  const cancel = () => {
    if (pressRef.current === null) return;
    pressRef.current = null;
    cancelPreview();
  };

  return (variables: TVariables, skip = false) => ({
    onPointerDown: (event: PointerEvent) => {
      if (skip || event.button > 0) return;
      pressRef.current = variables;
      preview(variables);
    },
    onPointerCancel: cancel,
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') cancel();
    },
    onClick: () => {
      const pressed = pressRef.current;
      pressRef.current = null;
      if (pressed === null && skip) return;
      commit(pressed ?? variables);
    },
  });
}
