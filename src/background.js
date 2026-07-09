const TRANSLATE_ENDPOINT = 'https://ghostzero.de/api/v1/translate';

async function translateTexts(texts, targetLang) {
  const res = await fetch(TRANSLATE_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      text: texts,
      source_lang: 'RU',
      target_lang: targetLang,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Translate API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.translations.map((t) => t.text);
}

chrome.runtime.onInstalled.addListener(async () => {
  const { enabled, targetLang } = await chrome.storage.sync.get(['enabled', 'targetLang']);
  await chrome.storage.sync.set({
    enabled: enabled ?? true,
    targetLang: targetLang ?? 'EN-US',
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'TRANSLATE_BATCH') return false;

  (async () => {
    try {
      const { targetLang } = await chrome.storage.sync.get(['targetLang']);
      const translations = await translateTexts(message.texts, targetLang || 'EN-US');
      sendResponse({ ok: true, translations });
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
  })();

  return true; // keep the message channel open for the async sendResponse
});
