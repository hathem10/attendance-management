(() => {
  const display = matchMedia('(display-mode: standalone)');
  let pending;
  const updateButtons = () => {
    for (const slot of document.querySelectorAll('.install-slot')) {
      if (!pending || display.matches || navigator.standalone) {
        slot.replaceChildren();
      } else if (!slot.firstChild) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-primary';
        button.style.cssText = 'margin-top:14px;min-height:44px;background:#0e6958;color:white;border-color:#16856f';
        button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-left:7px"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>تثبيت التطبيق';
        button.onclick = async () => {
          const prompt = pending;
          pending = null;
          updateButtons();
          try { await prompt.prompt(); }
          catch (error) { console.warn('Install prompt unavailable', error); }
        };
        slot.append(button);
      }
    }
  };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event;
    updateButtons();
  });
  window.addEventListener('appinstalled', () => {
    pending = null;
    updateButtons();
  });
  display.addEventListener?.('change', updateButtons);
  new MutationObserver(updateButtons).observe(document.getElementById('root'), {childList:true});

  const warning = document.getElementById('syncWarning');
  function status(message = '') {
    warning.textContent = navigator.onLine ? message : 'انقطع الاتصال. قد تكون الجداول المعروضة قديمة.';
    warning.hidden = !warning.textContent;
  }
  status();
  window.addEventListener('offline', () => status());
  window.addEventListener('online', () => {
    if (!activeProfile) return status();
    status('عاد الاتصال. قد تكون البيانات قديمة حتى تحديث الصفحة. احفظ تعديلاتك أولاً.');
    if (!admin) refreshStaff();
  });
  window.addEventListener('schedule-stale', () => status('تعذّر تحديث الجدول. قد تكون البيانات المعروضة قديمة.'));
  for (const event of ['schedule-current', 'locked']) window.addEventListener(event, () => status());

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'})
      .then(() => navigator.serviceWorker.ready)
      .then(reg => console.info('Attendance worker active', reg.scope))
      .catch(error => console.error('Attendance worker registration failed', error));
  }
})();
