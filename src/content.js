const CYRILLIC_RE = /[Ѐ-ӿ]/;
const PROCESSED_ATTR = 'data-ru-translate-processed';
const MAX_BATCH_SIZE = 30; // matches the backend's MAX_TEXTS limit
const MAX_QUEUE_SIZE = 150; // safety cap so a long rate-limit pause can't grow this unbounded

const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 10000;
const LOW_REMAINING_THRESHOLD = 5; // start slowing down once this close to the limit
const COMFORTABLE_REMAINING_THRESHOLD = 20; // ease back toward the baseline once this much headroom exists

let pendingQueue = [];
let batchTimer = null;
let observer = null;
let currentDelay = BASE_DELAY_MS;
let pausedUntil = 0;

function getMessageTextContainer(lineNode) {
  return lineNode.querySelector('[data-a-target="chat-line-message-body"]') || lineNode;
}

function extractText(container) {
  // Use the full text content rather than just `.text-fragment` children —
  // mentions (e.g. "@username") render as separate elements (links) and
  // were otherwise silently dropped from the extracted message text.
  return container.textContent.replace(/\s+/g, ' ').trim();
}

function insertTranslation(lineNode, translatedText) {
  if (lineNode.querySelector('.ru-translate-line')) return;
  const el = document.createElement('div');
  el.className = 'ru-translate-line';
  el.textContent = `→ ${translatedText}`;
  lineNode.appendChild(el);
}

function scheduleFlush(delay) {
  clearTimeout(batchTimer);
  batchTimer = setTimeout(flushQueue, delay);
}

function adjustDelay(rateLimit) {
  const remaining = rateLimit?.remaining;
  if (remaining == null) return;

  if (remaining <= LOW_REMAINING_THRESHOLD) {
    currentDelay = Math.min(currentDelay * 1.5, MAX_DELAY_MS);
  } else if (remaining >= COMFORTABLE_REMAINING_THRESHOLD) {
    currentDelay = Math.max(currentDelay * 0.8, BASE_DELAY_MS);
  }
}

function sendBatch(batch) {
  // If the extension was reloaded/updated (e.g. during development, or a
  // Chrome auto-update) while this tab's content script was still running,
  // its connection to the extension is permanently dead until the page is
  // reloaded. Merely *accessing* chrome.runtime.id can throw synchronously
  // in that state (not just calling sendMessage), so the check itself has
  // to be inside the try — a guard placed before the try isn't protected.
  try {
    if (!chrome.runtime?.id) {
      stop();
      return;
    }

    chrome.runtime.sendMessage({ type: 'TRANSLATE_BATCH', texts: batch.map((b) => b.text) }, (response) => {
      if (chrome.runtime.lastError || !response) return;

      if (!response.ok) {
        if (response.error === 'rate_limited') {
          // Put the batch back at the front of the queue and wait it out —
          // a delayed translation is still useful, a dropped one isn't.
          pendingQueue = [...batch, ...pendingQueue];
          const retryDelay = response.retryAfterMs || 10000;
          pausedUntil = Date.now() + retryDelay;
          currentDelay = MAX_DELAY_MS;
          scheduleFlush(retryDelay);
        } else {
          console.error('[Twitch RU Translator] Translation failed:', response.error);
        }
        return;
      }

      response.translations.forEach((translated, i) => {
        insertTranslation(batch[i].lineNode, translated);
      });

      adjustDelay(response.rateLimit);
    });
  } catch (err) {
    stop();
  }
}

function flushQueue() {
  clearTimeout(batchTimer);
  batchTimer = null;

  const now = Date.now();
  if (now < pausedUntil) {
    scheduleFlush(pausedUntil - now);
    return;
  }

  if (pendingQueue.length === 0) return;

  // Only ever send up to MAX_BATCH_SIZE per request — the queue can grow
  // past that while paused, and the backend rejects batches larger than this.
  const batch = pendingQueue.slice(0, MAX_BATCH_SIZE);
  pendingQueue = pendingQueue.slice(MAX_BATCH_SIZE);

  sendBatch(batch);

  if (pendingQueue.length > 0) {
    scheduleFlush(pendingQueue.length >= MAX_BATCH_SIZE ? 0 : currentDelay);
  }
}

function queueForTranslation(lineNode, text) {
  if (pendingQueue.length >= MAX_QUEUE_SIZE) {
    pendingQueue.shift(); // drop the oldest — least useful message to translate late
  }
  pendingQueue.push({ lineNode, text });

  if (pendingQueue.length >= MAX_BATCH_SIZE) {
    scheduleFlush(0);
    return;
  }

  if (!batchTimer) {
    scheduleFlush(currentDelay);
  }
}

function handleChatLine(lineNode) {
  if (lineNode.hasAttribute(PROCESSED_ATTR)) return;
  lineNode.setAttribute(PROCESSED_ATTR, '1');

  const text = extractText(getMessageTextContainer(lineNode));
  if (!text || !CYRILLIC_RE.test(text)) return;

  queueForTranslation(lineNode, text);
}

function scanNode(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  if (node.matches?.('[data-a-target="chat-line-message"]')) {
    handleChatLine(node);
  }
  node.querySelectorAll?.('[data-a-target="chat-line-message"]').forEach(handleChatLine);
}

function start() {
  if (observer) return;
  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach(scanNode);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  document.querySelectorAll('[data-a-target="chat-line-message"]').forEach(handleChatLine);
}

function stop() {
  observer?.disconnect();
  observer = null;
  clearTimeout(batchTimer);
  batchTimer = null;
}

chrome.storage.sync.get(['enabled'], ({ enabled }) => {
  if (enabled !== false) start();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes.enabled) return;
  if (changes.enabled.newValue === false) {
    stop();
  } else {
    start();
  }
});
