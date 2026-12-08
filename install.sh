#!/bin/sh
# Install / update the "Copy Note URL" script on a Trilium server via ETAPI.
#
#   curl -fsSL https://raw.githubusercontent.com/bergercookie/trilium-copy-note-url/main/install.sh \
#     | TRILIUM_URL=https://trilium.example.com TRILIUM_TOKEN=... sh
#
# Create an ETAPI token in Trilium: Options -> ETAPI -> Create new token.
# Optional: PARENT_NOTE_ID (default: root), SHORTCUT (default: ctrl+alt+u).
# Requires: curl, jq.
set -eu

: "${TRILIUM_URL:?set TRILIUM_URL, e.g. https://trilium.example.com}"
: "${TRILIUM_TOKEN:?set TRILIUM_TOKEN (Options -> ETAPI)}"
PARENT_NOTE_ID="${PARENT_NOTE_ID:-root}"
SHORTCUT="${SHORTCUT:-ctrl+alt+u}"
BASE="${TRILIUM_URL%/}"
RAW_URL="https://raw.githubusercontent.com/bergercookie/trilium-copy-note-url/main/src/copy-note-url.js"

# Use the local copy when run from a checkout, otherwise download it.
SRC="$(dirname "$0")/src/copy-note-url.js"
if [ ! -f "$SRC" ]; then
  SRC="$(mktemp)"
  trap 'rm -f "$SRC"' EXIT
  curl -fsSL "$RAW_URL" -o "$SRC"
fi

api() { curl -fsS -H "Authorization: ${TRILIUM_TOKEN}" "$@"; }

existing=$(api -G "$BASE/etapi/notes" --data-urlencode "search=#copyNoteUrlScript" \
  | jq -r '.results[0].noteId // empty')

if [ -n "$existing" ]; then
  echo "Updating existing script note $existing"
  api -X PUT -H "Content-Type: text/plain" --data-binary @"$SRC" "$BASE/etapi/notes/$existing/content" >/dev/null
  note_id=$existing
else
  echo "Creating script note under $PARENT_NOTE_ID"
  body=$(jq -n --arg p "$PARENT_NOTE_ID" --rawfile c "$SRC" \
    '{parentNoteId:$p,title:"Copy Note URL",type:"code",mime:"application/javascript;env=frontend",content:$c}')
  note_id=$(api -X POST -H "Content-Type: application/json" -d "$body" "$BASE/etapi/create-note" | jq -r '.note.noteId')
  add_label() {
    api -X POST -H "Content-Type: application/json" \
      -d "$(jq -n --arg n "$note_id" --arg k "$1" --arg v "$2" '{noteId:$n,type:"label",name:$k,value:$v}')" \
      "$BASE/etapi/attributes" >/dev/null
  }
  add_label run frontendStartup
  add_label copyNoteUrlScript ""
  add_label baseUrl "$BASE"
  add_label copyUrlShortcut "$SHORTCUT"
fi

echo "Done (note $note_id). Reload Trilium (Ctrl+R / F5) to activate."
