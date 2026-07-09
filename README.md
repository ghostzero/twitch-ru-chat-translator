# Twitch RU Chat Translator

A Chrome extension that automatically translates Russian messages in Twitch chat. Translated text appears as a small line right under the original message — nothing to click, nothing to configure.

No account, sign-up, or API key needed. Translation is handled for free by a backend at ghostzero.de.

## Installation

This extension isn't on the Chrome Web Store, so it needs to be installed manually. This takes about two minutes and only needs to be done once.

**1. Download the extension**

Download it from **[ghostzero.de/projects/twitch-ru-chat-translator](https://ghostzero.de/projects/twitch-ru-chat-translator)** and save the ZIP file somewhere you can find it (e.g. your Downloads folder).

**2. Unzip the file**

Find the downloaded ZIP file and extract/unzip it. You should end up with a folder (not a ZIP) named something like `twitch-ru-chat-translator`.

- **Windows:** Right-click the ZIP file → "Extract All..."
- **Mac:** Double-click the ZIP file — it unzips automatically.

**3. Open Chrome's extensions page**

Open a new tab in Chrome and go to:

```
chrome://extensions
```

**4. Turn on Developer mode**

In the top-right corner of that page, switch on the **Developer mode** toggle.

> This sounds intimidating, but it just means "allow installing extensions that aren't from the Chrome Web Store." It's required any time you install an extension from outside the Store, and it's completely safe.

**5. Load the extension**

Click the **Load unpacked** button that appeared after enabling Developer mode, then select the folder you unzipped in step 2 (the one containing `manifest.json`).

The extension should now appear in your extensions list and its icon in the Chrome toolbar.

**6. You're done**

Open any Twitch stream with Russian chat messages. Translations will start appearing automatically under Russian messages within a second or two.

## Choosing a language

By default, messages are translated to English. To switch to German (or turn the extension off entirely):

1. Click the extension's icon in the Chrome toolbar (puzzle-piece icon → pin it for easy access).
2. Pick a language from the "Translate to" dropdown and click **Save**.

## Updating

Since the extension isn't installed from the Chrome Web Store, it won't update automatically. To get a newer version, download the latest ZIP again, unzip it over the old folder, and click the refresh icon for the extension on `chrome://extensions`.

## Privacy

To produce a translation, the text of Russian chat messages is sent to the ghostzero.de translation API, which forwards it to DeepL. No other data (usernames, account info, browsing history) is collected or sent anywhere. Nothing is stored server-side.

## Troubleshooting

- **Nothing gets translated:** Make sure you're on `twitch.tv` chat (not a mobile app or embedded player), and that the message actually contains Cyrillic characters.
- **The "Load unpacked" button is missing:** Double-check that Developer mode (step 4) is switched on.
- **Chrome shows a warning about "Developer mode extensions":** This is expected for any extension installed outside the Web Store — it's just Chrome reminding you where the extension came from, not an error.

## License

MIT
