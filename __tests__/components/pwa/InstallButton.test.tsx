import { act, fireEvent, render, screen } from '@testing-library/react';
import InstallButton from '@/components/pwa/InstallButton';
import { resetInstallState } from '@/libs/pwa/installStore';

jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));

let standalone = false;

beforeEach(() => {
  standalone = false;
  resetInstallState();
  window.matchMedia = jest.fn(() => ({ matches: standalone })) as unknown as typeof window.matchMedia;
  jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14)');
});

afterEach(() => jest.restoreAllMocks());

const offerInstall = () => {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: jest.fn(async () => {}),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
};

const button = () => screen.queryByRole('button', { name: 'Instalar app' });

describe('InstallButton', () => {
  it('stays hidden without the browser event', () => {
    render(<InstallButton />);
    expect(button()).toBeNull();
  });

  it('prompts only on tap and disappears afterwards', async () => {
    render(<InstallButton />);
    const event = offerInstall();
    expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(button()!);
    });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(button()).toBeNull();
  });

  it('disappears once installed', () => {
    render(<InstallButton />);
    offerInstall();
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(button()).toBeNull();
  });

  it('is hidden in standalone mode', () => {
    standalone = true;
    render(<InstallButton />);
    offerInstall();
    expect(button()).toBeNull();
  });

  it('shows instructions instead of a button on iOS', () => {
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)');
    render(<InstallButton />);
    expect(screen.getByText('iPhone: Partilhar > Adicionar ao ecrã principal')).toBeTruthy();
    expect(button()).toBeNull();
  });
});
