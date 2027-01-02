(() => {
  const MIN_DELAY = 2000;
  const MAX_DELAY = 4000;
  let language = 'pt';
  try {
    language = localStorage.getItem('foodlister_lang') || 'pt';
  } catch {
    language = 'pt';
  }
  if (language === 'en') {
    document.documentElement.lang = 'en';
    document.getElementById('title').textContent = "You're offline";
    document.getElementById('description').textContent = "We'll open the page as soon as the network is back.";
    document.getElementById('retry').textContent = 'Try again';
  }

  let delay = MIN_DELAY;
  let timer = null;

  const probe = async () => {
    clearTimeout(timer);
    try {
      const response = await fetch('/health.json', { cache: 'no-store' });
      if (response.ok) {
        location.reload();
        return;
      }
    } catch {
      delay = Math.min(delay + 1000, MAX_DELAY);
    }
    schedule();
  };

  const schedule = () => {
    clearTimeout(timer);
    if (document.visibilityState === 'visible') timer = setTimeout(probe, delay);
  };

  document.getElementById('retry').addEventListener('click', () => location.reload());
  window.addEventListener('online', probe);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') probe();
    else clearTimeout(timer);
  });
  schedule();
})();
