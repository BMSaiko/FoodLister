import { NextResponse } from 'next/server';

export function textTooLongResponse(max: number) {
  return NextResponse.json(
    { error: `Text must be at most ${max} characters`, code: 'TEXT_TOO_LONG' },
    { status: 400 }
  );
}
