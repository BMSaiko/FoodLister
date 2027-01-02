import { connection } from '@/libs/network/connection';
import { offlineClickGuard, onNavigationBlocked } from '@/libs/network/navigationGuard';

const click = (attributes: Record<string, string>, init: MouseEventInit = {}) => {
  const link = document.createElement('a');
  Object.entries(attributes).forEach(([name, value]) => link.setAttribute(name, value));
  document.body.append(link);
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, 'target', { value: link });
  offlineClickGuard(event);
  link.remove();
  return event.defaultPrevented;
};

afterEach(() => jest.restoreAllMocks());

describe('offline navigation guard', () => {
  const blocked = jest.fn();
  beforeAll(() => {
    onNavigationBlocked(blocked);
  });
  beforeEach(() => blocked.mockClear());

  it('lets every link through while online', () => {
    expect(click({ href: '/lists' })).toBe(false);
    expect(blocked).not.toHaveBeenCalled();
  });

  it('stops internal page links while offline', () => {
    jest.spyOn(connection, 'isOffline').mockReturnValue(true);
    expect(click({ href: '/lists' })).toBe(true);
    expect(blocked).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ href: '#section' }, {}],
    [{ href: 'https://other.test/x' }, {}],
    [{ href: '/lists', target: '_blank' }, {}],
    [{ href: '/lists' }, { ctrlKey: true }],
  ])('keeps %j %j working while offline', (attributes, init) => {
    jest.spyOn(connection, 'isOffline').mockReturnValue(true);
    expect(click(attributes, init)).toBe(false);
  });
});
