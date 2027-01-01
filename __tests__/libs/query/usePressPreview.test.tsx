import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { usePressPreview } from '@/libs/query/usePressPreview';

const preview = jest.fn();
const cancelPreview = jest.fn();
const commit = jest.fn();

function Harness() {
  const [done, setDone] = useState(false);
  const bind = usePressPreview<string>({
    preview: value => {
      preview(value);
      setDone(true);
    },
    cancelPreview: () => {
      cancelPreview();
      setDone(false);
    },
    commit,
  });
  return <button {...bind('a', done)}>go</button>;
}

const button = () => screen.getByRole('button');

beforeEach(() => jest.clearAllMocks());

it('previews on press and commits on click even once the preview marks it done', () => {
  render(<Harness />);
  fireEvent.pointerDown(button(), { button: 0 });
  expect(preview).toHaveBeenCalledWith('a');
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(button());
  expect(commit).toHaveBeenCalledTimes(1);
});

it('reverts when the press is cancelled and ignores the secondary button', () => {
  render(<Harness />);
  fireEvent(button(), new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
  expect(preview).not.toHaveBeenCalled();
  fireEvent.pointerDown(button(), { button: 0 });
  fireEvent.pointerCancel(button());
  expect(cancelPreview).toHaveBeenCalledTimes(1);
  expect(commit).not.toHaveBeenCalled();
});

it('commits a keyboard click without a press', () => {
  render(<Harness />);
  fireEvent.click(button());
  expect(preview).not.toHaveBeenCalled();
  expect(commit).toHaveBeenCalledWith('a');
});
