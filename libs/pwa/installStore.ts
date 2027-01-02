export type InstallOption = 'none' | 'prompt' | 'ios';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

let promptEvent: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach(listener => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    notify();
  });
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function getInstallOption(): InstallOption {
  if (installed || isStandalone()) return 'none';
  if (promptEvent) return 'prompt';
  return isIos() ? 'ios' : 'none';
}

export const getServerInstallOption = (): InstallOption => 'none';

export function subscribeInstallOption(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function promptInstall() {
  const event = promptEvent;
  promptEvent = null;
  notify();
  await event?.prompt();
}

export function resetInstallState() {
  promptEvent = null;
  installed = false;
}
