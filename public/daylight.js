// Lights the drawn airfield for the time of day at Addison Airport, not the
// visitor's own clock. Loaded in <head> so the sky is right on the first paint.
// Without it the page stays at dusk, the default in styles.css.
(() => {
  let hour;
  try {
    hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Chicago' }).format(new Date()));
  } catch {
    return;
  }
  const light = hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'dusk' : 'night';
  document.documentElement.dataset.light = light;
})();
