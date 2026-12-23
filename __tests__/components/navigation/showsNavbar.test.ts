import { showsNavbar } from '@/components/ui/navigation/showsNavbar';

describe('showsNavbar', () => {
  it.each(['/', '/map', '/restaurants/1/edit', '/users/settings', '/administration', '/authors'])('shows the navbar on %s', (path) => {
    expect(showsNavbar(path)).toBe(true);
  });

  it.each(['/auth/signin', '/admin', '/admin/users', '/unauthorized'])('hides the navbar on %s', (path) => {
    expect(showsNavbar(path)).toBe(false);
  });
});
