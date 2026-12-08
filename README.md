# trilium-copy-note-url

Trilium script that copies a note's full URL on your self-hosted server to the clipboard.

- Right-click a note in the tree → **Copy note URL**
- `Ctrl+Alt+U` → copy the active note's URL

## Install

1. Create a **Code → JS frontend** note, paste [`src/copy-note-url.js`](src/copy-note-url.js).
2. Add the labels:
   ```
   #run=frontendStartup
   #baseUrl=https://trilium.example.com
   ```
3. Reload Trilium.

Or install from the command line (needs `curl`, `jq` and an ETAPI token from *Options → ETAPI*):

```sh
curl -fsSL https://raw.githubusercontent.com/bergercookie/trilium-copy-note-url/main/install.sh \
  | TRILIUM_URL=https://trilium.example.com TRILIUM_TOKEN=... sh
```

## Labels

| Label | Default | |
|---|---|---|
| `#baseUrl` | current origin | server URL in the link |
| `#copyUrlShortcut` | `ctrl+alt+u` | empty disables |
| `#copyUrlWithPath` | `false` | include full tree path |

> [!NOTE]
> The context-menu entry hooks into Trilium's DOM (no public API); tested successfully on Trilium 0.108.0.
