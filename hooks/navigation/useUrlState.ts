'use client';

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';

export interface UrlField<T> {
  param: string;
  fallback: T;
  parse: (raw: string) => T | undefined;
  serialize: (value: T) => string;
}

export type UrlSchema<S> = { [K in keyof S]: UrlField<S[K]> };

export type UrlStateUpdate<S> = Partial<S> | ((current: S) => Partial<S>);

interface ParamsReader {
  get: (name: string) => string | null;
}

interface NumberRange {
  min?: number;
  max?: number;
}

export function textField(param: string, fallback = ''): UrlField<string> {
  return { param, fallback, parse: (raw) => raw, serialize: (value) => value };
}

export function numberField<F extends number | null>(
  param: string,
  fallback: F,
  { min = -Infinity, max = Infinity }: NumberRange = {},
): UrlField<number | F> {
  return {
    param,
    fallback,
    parse: (raw) => {
      if (!raw.trim()) return undefined;
      const value = Number(raw);
      return Number.isFinite(value) && value >= min && value <= max ? value : undefined;
    },
    serialize: (value) => (value === null ? '' : String(value)),
  };
}

export function listField(param: string): UrlField<string[]> {
  return {
    param,
    fallback: [],
    parse: (raw) => Array.from(new Set(raw.split(',').filter(Boolean))),
    serialize: (value) => value.join(','),
  };
}

export function choiceField<T extends string>(
  param: string,
  options: readonly T[],
  fallback: T,
): UrlField<T> {
  return {
    param,
    fallback,
    parse: (raw) => options.find((option) => option === raw),
    serialize: (value) => value,
  };
}

export function flagField(param: string): UrlField<boolean> {
  return {
    param,
    fallback: false,
    parse: (raw) => (raw === '1' ? true : undefined),
    serialize: (value) => (value ? '1' : ''),
  };
}

export function readUrlState<S extends object>(schema: UrlSchema<S>, params: ParamsReader): S {
  const state = {} as S;
  for (const key of Object.keys(schema) as Array<keyof S>) {
    const field = schema[key];
    const raw = params.get(field.param);
    const parsed = raw === null ? undefined : field.parse(raw);
    state[key] = parsed === undefined ? field.fallback : parsed;
  }
  return state;
}

export function mergeUrlState<S extends object>(
  schema: UrlSchema<S>,
  search: string,
  state: S,
): URLSearchParams {
  const params = new URLSearchParams(search);
  for (const key of Object.keys(schema) as Array<keyof S>) {
    const field = schema[key];
    const value = field.serialize(state[key]);
    if (value === '' || value === field.serialize(field.fallback)) params.delete(field.param);
    else params.set(field.param, value);
  }
  return params;
}

export function useUrlState<S extends object>(schema: UrlSchema<S>) {
  const searchParams = useSearchParams();
  const signature = JSON.stringify(
    (Object.keys(schema) as Array<keyof S>).map((key) => searchParams?.get(schema[key].param) ?? null),
  );

  const state = useMemo(() => {
    const raws = JSON.parse(signature) as Array<string | null>;
    const byParam = new Map(
      (Object.keys(schema) as Array<keyof S>).map((key, index) => [schema[key].param, raws[index]]),
    );
    return readUrlState(schema, { get: (name) => byParam.get(name) ?? null });
  }, [schema, signature]);

  const setState = useCallback(
    (update: UrlStateUpdate<S>) => {
      const { pathname, search, hash } = window.location;
      const current = readUrlState(schema, new URLSearchParams(search));
      const changes = typeof update === 'function' ? update(current) : update;
      const query = mergeUrlState(schema, search, { ...current, ...changes }).toString();
      const next = `${pathname}${query ? `?${query}` : ''}${hash}`;
      if (next !== `${pathname}${search}${hash}`) window.history.replaceState(null, '', next);
    },
    [schema],
  );

  return [state, setState] as const;
}
