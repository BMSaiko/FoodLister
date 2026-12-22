import { NextResponse } from 'next/server';

export function serverError(context: string, cause?: unknown, code?: string) {
  console.error(context, cause ?? '');
  return NextResponse.json({ error: 'Internal server error', ...(code && { code }) }, { status: 500 });
}
