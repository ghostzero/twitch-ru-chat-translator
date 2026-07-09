const CYRILLIC_RE = /[Ѐ-ӿ]/;
const PROCESSED_ATTR = 'data-ru-translate-processed';
const BATCH_DELAY_MS = 250;
const MAX_BATCH_SIZE = 30;

let pendingQueue = [];
let batchTimer = null;
let observer = null;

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

function flushQueue() {
  clearTimeout(batchTimer);
  batchTimer = null;
  if (pendingQueue.length === 0) return;

  const batch = pendingQueue;
  pendingQueue = [];

  chrome.runtime.sendMessage({ type: 'TRANSLATE_BATCH', texts: batch.map((b) => b.text) }, (response) => {
    if (chrome.runtime.lastError || !response) return;

    if (!response.ok) {
      console.error('[Twitch RU Translator] Translation failed:', response.error);
      return;
    }

    response.translations.forEach((translated, i) => {
      insertTranslation(batch[i].lineNode, translated);
    });
  });
}

function queueForTranslation(lineNode, text) {
  pendingQueue.push({ lineNode, text });
  if (pendingQueue.length >= MAX_BATCH_SIZE) {
    flushQueue();
    return;
  }
  if (!batchTimer) {
    batchTimer = setTimeout(flushQueue, BATCH_DELAY_MS);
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
