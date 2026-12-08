/**
 * Copy Note URL — a Trilium Notes frontend script.
 *
 * Adds three ways to copy the full, shareable URL of a note to the clipboard:
 *   1. A "Copy note URL" entry in the note-tree right-click context menu
 *      (acts on the note you right-clicked).
 *   2. A global keyboard shortcut (default Ctrl+Alt+U) acting on the active note.
 *   3. A "Copy note URL" command, usable from a launcher button
 *      (see README) — also acts on the active note.
 *
 * Configuration (labels on THIS script note):
 *   #baseUrl=https://trilium.example.com   Server URL to use. Default: the URL
 *                                          the current Trilium tab was loaded from.
 *   #copyUrlShortcut=ctrl+alt+u            Keyboard shortcut. Empty value disables it.
 *   #copyUrlWithPath=false                 true: URL includes the full tree path
 *                                          (#root/a/b/c). false (default): the short
 *                                          form (#root/c) — stable if the note is moved.
 *
 * Required attributes on this note: #run=frontendStartup, type "JS frontend".
 */
(() => {
  const MENU_LABEL = "Copy note URL";
  const NS = "copyNoteUrl";

  // ---------------------------------------------------------------- teardown
  // Re-running the script (e.g. after editing it) must not stack listeners.
  if (window[NS] && typeof window[NS].dispose === "function") {
    window[NS].dispose();
  }

  // ------------------------------------------------------------------ config
  const scriptNote = api.startNote;
  const label = (name, fallback) => {
    const v = scriptNote.getLabelValue(name);
    return v === null || v === undefined ? fallback : v;
  };

  const trimSlashes = (s) => s.replace(/\/+$/, "");

  function getBaseUrl() {
    const configured = (label("baseUrl", "") || "").trim();
    if (configured) return trimSlashes(configured);
    // Default: current origin + path prefix (supports reverse-proxy sub-paths).
    return trimSlashes(window.location.origin + window.location.pathname);
  }

  /** Pure helper: build the URL. `pathIds` is root->note, or just [noteId]. */
  function buildUrl(base, pathIds, withPath) {
    const ids = pathIds.filter((id) => id && id !== "root");
    const noteId = ids[ids.length - 1];
    if (!noteId) return `${base}/#root`;
    return withPath ? `${base}/#root/${ids.join("/")}` : `${base}/#root/${noteId}`;
  }

  function urlFor(pathIds) {
    const withPath = String(label("copyUrlWithPath", "false")).toLowerCase() === "true";
    return buildUrl(getBaseUrl(), pathIds, withPath);
  }

  // --------------------------------------------------------------- clipboard
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {
      // fall through to legacy path
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  async function copyUrl(pathIds) {
    const url = urlFor(pathIds);
    if (await copyText(url)) {
      api.showMessage(`Copied: ${url}`);
    } else {
      api.showError(`Could not access the clipboard. URL: ${url}`);
    }
  }

  // ------------------------------------------------------------ active note
  function activeNotePathIds() {
    const path =
      (typeof api.getActiveContextNotePath === "function" && api.getActiveContextNotePath()) || "";
    if (path) return path.split("/");
    const note = api.getActiveContextNote();
    return note ? [note.noteId] : [];
  }

  function copyActiveNoteUrl() {
    const ids = activeNotePathIds();
    if (!ids.length) {
      api.showError("No active note.");
      return;
    }
    return copyUrl(ids);
  }

  // ------------------------------------------------------ tree context menu
  // Trilium has no public API for extending the tree context menu, so we
  // remember which tree node was right-clicked and, when the menu appears,
  // append our own entry to it.
  let pending = null; // { pathIds, at }

  function nodePathIds(node) {
    const chain = [];
    for (let n = node; n; n = n.parent) {
      const id = n.data && n.data.noteId;
      if (id) chain.unshift(id);
    }
    return chain;
  }

  function onContextMenu(e) {
    const target = e.target instanceof Element ? e.target : null;
    const el = target && target.closest(".fancytree-node");
    if (!el || !window.$ || !$.ui || !$.ui.fancytree) {
      pending = null;
      return;
    }
    const node = $.ui.fancytree.getNode(el);
    const ids = node ? nodePathIds(node) : [];
    pending = ids.length ? { pathIds: ids, at: Date.now() } : null;
  }

  function injectMenuItem(container) {
    if (!pending || Date.now() - pending.at > 2000) return;
    const menu = container.querySelector(".dropdown-menu") || container;
    if (menu.querySelector(`[data-${NS}]`)) return;

    const { pathIds } = pending;
    pending = null;

    const item = document.createElement("li");
    item.className = "dropdown-item";
    item.setAttribute(`data-${NS}`, "1");
    item.setAttribute("tabindex", "0");
    item.innerHTML = '<span class="bx bx-link"></span> ';
    item.appendChild(document.createTextNode(MENU_LABEL));
    item.addEventListener("click", (ev) => {
      ev.stopPropagation();
      container.style.display = "none";
      menu.classList.remove("show");
      copyUrl(pathIds);
    });
    // Put it near the top so it is easy to find.
    menu.insertBefore(item, menu.firstChild);
  }

  const observer = new MutationObserver(() => {
    const container = document.getElementById("context-menu-container");
    if (container && container.childElementCount > 0) injectMenuItem(container);
  });

  document.addEventListener("contextmenu", onContextMenu, true);
  observer.observe(document.body, { childList: true, subtree: true });

  // --------------------------------------------------------------- shortcut
  const shortcut = (label("copyUrlShortcut", "ctrl+alt+u") || "").trim();
  const shortcutNamespace = `${NS}-${Date.now()}`;
  if (shortcut) {
    api.bindGlobalShortcut(shortcut, copyActiveNoteUrl, shortcutNamespace);
  }

  // ---------------------------------------------------------------- exports
  window[NS] = {
    copyActiveNoteUrl, // call from a launcher: window.copyNoteUrl.copyActiveNoteUrl()
    buildUrl, // exposed for testing
    dispose() {
      document.removeEventListener("contextmenu", onContextMenu, true);
      observer.disconnect();
      if (shortcut) api.removeGlobalShortcut(shortcut, shortcutNamespace);
      delete window[NS];
    },
  };
})();
