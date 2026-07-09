const enabledEl = document.getElementById('enabled');
const targetLangEl = document.getElementById('targetLang');
const statusEl = document.getElementById('status');
const saveBtn = document.getElementById('save');

async function load() {
  const { enabled, targetLang } = await chrome.storage.sync.get(['enabled', 'targetLang']);
  enabledEl.checked = enabled !== false;
  targetLangEl.value = targetLang || 'EN-US';
}

saveBtn.addEventListener('click', async () => {
  await chrome.storage.sync.set({
    enabled: enabledEl.checked,
    targetLang: targetLangEl.value,
  });
  statusEl.textContent = 'Saved.';
  setTimeout(() => {
    statusEl.textContent = '';
  }, 1500);
});

load();
