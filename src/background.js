const TRANSLATE_ENDPOINT = 'https://ghostzero.de/api/v1/translate';

// Shared across every tab using the extension, since they all funnel through
// this one service worker to make the actual network call. If one tab gets
// rate-limited, every tab should back off — not just the one that got the 429.
let pausedUntil = 0;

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

  if (res.status === 429) {
    const retryAfterSec = Number(res.headers.get('Retry-After')) || 60;
    const retryAfterMs = retryAfterSec * 1000;
    pausedUntil = Date.now() + retryAfterMs;
    const err = new Error('Rate limited');
    err.rateLimited = true;
    err.retryAfterMs = retryAfterMs;
    throw err;
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Translate API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  const remainingHeader = res.headers.get('X-RateLimit-Remaining');

  return {
    translations: data.translations.map((t) => t.text),
    rateLimit: {
      limit: Number(res.headers.get('X-RateLimit-Limit')) || null,
      remaining: remainingHeader === null ? null : Number(remainingHeader),
    },
  };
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
    const remainingPause = pausedUntil - Date.now();
    if (remainingPause > 0) {
      sendResponse({ ok: false, error: 'rate_limited', retryAfterMs: remainingPause });
      return;
    }

    try {
      const { targetLang } = await chrome.storage.sync.get(['targetLang']);
      const { translations, rateLimit } = await translateTexts(message.texts, targetLang || 'EN-US');
      sendResponse({ ok: true, translations, rateLimit });
    } catch (err) {
      if (err.rateLimited) {
        sendResponse({ ok: false, error: 'rate_limited', retryAfterMs: err.retryAfterMs });
      } else {
        sendResponse({ ok: false, error: err.message });
      }
    }
  })();

  return true; // keep the message channel open for the async sendResponse
});
