# FormVault — Local Web Form & Rich-Editor Draft Auto-Saver

> Silently saves everything you type into web forms and rich-text editors locally so a crash or refresh never wipes your work—strictly excluding passwords and sensitive fields.

**Manifest V3 (`v1.1.0`)** · Local-First · Zero Login · Zero Tracking

![FormVault Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Encrypted Local Draft Guard | 2. Restorable Form Drafts |
| :---: | :---: |
| ![1. Encrypted Local Draft Guard](docs/01-overview.png)<br>_Watches textarea & contenteditable forms automatically while excluding passwords._ | ![2. Restorable Form Drafts](docs/02-action.png)<br>_Recovers unsaved typed content cleanly after accidental tab closes or reloads._ |

| 3. Search & Site Exclusions | 4. Two-Step Shred All |
| :---: | :---: |
| ![3. Search & Site Exclusions](docs/03-controls.png)<br>_Search saved drafts by domain or exclude sensitive sites cleanly._ | ![4. Two-Step Shred All](docs/04-result.png)<br>_Securely wipes stored drafts with confirmation guardrails._ |

## Overview
Silently auto-saves web form & rich-editor drafts locally with SPA/modal recovery, domain exclusions, and strict sensitive-field filtering. Built using `Toolbar Action Popup, Content Script Page Integration, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Debounced auto-save for `<textarea>`, text `<input>`, and `[contenteditable="true"]` editors (Gmail, Notion, X, Reddit, LinkedIn, Substack)
- Ironclad exclusion of passwords, credit cards, OTPs, `SENSITIVE_RX` metadata on all fields (including `<textarea>` & `aria-label`), and Incognito
- Clears draft automatically on form `submit` with a quick 5-second **Undo** option
- SPA route-change & dynamic modal form detection + significant query param awareness (`?thread=`, `?id=`, `?issue=`)
- Shadow DOM 1-click Restore banner with React/Vue-safe native value setter
- Searchable Local Draft Vault with Open URL (`↗`), Copy as Markdown, Domain Exclusions, Reset Exclusions, and confirmed Shred All controls
- Automatic open-tab injection on install/startup

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Reset Exclusions`
- `Shred All`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `storage, activeTab, scripting`

- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.

- **Host access (`http://*/*, https://*/*`)**: Used solely for local DOM integration without sending page data off-device.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/formvault.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `formvault` folder.

## Project Structure
```text
formvault/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
content/
  form_watcher.js
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
