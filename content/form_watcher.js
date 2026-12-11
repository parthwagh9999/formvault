// FormVault — Privacy-First Local Form & Rich-Editor Draft Auto-Saver
(() => {
  if (window.__formVaultInjected) return;
  window.__formVaultInjected = true;
  if (chrome.extension.inIncognitoContext) return;

  const HOST = location.hostname.replace(/^www\./, "");
  const SENSITIVE_RX = /pass|cvv|cvc|card|cc-|ssn|otp|pin|secret|token/i;
  const SIGNIFICANT_PARAMS = new Set([
    "thread", "id", "issue", "post", "ticket", "reply", "compose", "draft", "comment", "topic", "p", "v"
  ]);

  let saveTimer = null;
  let lastHref = location.href;
  let lastBannerKey = "";
  let bannerHost = null;
  let excludedHosts = [];

  chrome.storage.local.get("fvExcluded", ({ fvExcluded = [] }) => {
    excludedHosts = Array.isArray(fvExcluded) ? fvExcluded : [];
    checkAndOfferRestore();
  });

  chrome.storage.onChanged.addListener((c) => {
    if (c.fvExcluded) {
      excludedHosts = Array.isArray(c.fvExcluded.newValue) ? c.fvExcluded.newValue : [];
      if (isExcluded()) {
        bannerHost?.remove();
        bannerHost = null;
      } else {
        checkAndOfferRestore();
      }
    }
  });

  function isExcluded() {
    return excludedHosts.includes(HOST);
  }

  function getPageKey() {
    const u = new URL(location.href);
    const sig = [];
    for (const [k, v] of u.searchParams.entries()) {
      if (SIGNIFICANT_PARAMS.has(k.toLowerCase()) && v) {
        sig.push([k.toLowerCase(), v]);
      }
    }
    sig.sort((a, b) => a[0].localeCompare(b[0]));
    const qs = sig.map(([k, v]) => `${k}=${v}`).join("&");
    return `${u.origin}${u.pathname}${qs ? "?" + qs : ""}`;
  }

  function getFieldMeta(el) {
    return [
      el.name || "",
      el.id || "",
      el.autocomplete || "",
      el.getAttribute("aria-label") || "",
      el.getAttribute("placeholder") || ""
    ].join(" ");
  }

  function isContentEditableRoot(el) {
    if (!el || !el.isContentEditable) return false;
    const ce = el.getAttribute("contenteditable");
    return ce === "true" || ce === "" || ce === "plaintext-only";
  }

  function resolveEditableTarget(node) {
    if (!node || node.nodeType !== 1) return null;
    if (node.tagName === "TEXTAREA" || node.tagName === "INPUT") return node;
    const ce = node.closest?.('[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]');
    return ce || null;
  }

  function isSafeField(el) {
    if (!el || !el.tagName) return false;
    const meta = getFieldMeta(el);
    if (SENSITIVE_RX.test(meta)) return false;

    if (el.tagName === "TEXTAREA") return true;
    if (isContentEditableRoot(el)) return true;
    if (el.tagName !== "INPUT") return false;
    if (/^(password|hidden|search|checkbox|radio|file|submit|button|reset|image)$/i.test(el.type)) return false;
    return true;
  }

  function collectFields() {
    const raw = [...document.querySelectorAll('textarea, input, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]')];
    return raw.filter((el) => {
      if (!isSafeField(el)) return false;
      // Skip nested contenteditable inside another contenteditable
      if (isContentEditableRoot(el) && el.parentElement?.closest('[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]')) {
        return false;
      }
      return true;
    });
  }

  function getFieldValue(el) {
    if (isContentEditableRoot(el)) return (el.innerText || el.textContent || "").trim();
    return (el.value || "").trim();
  }

  function fieldKey(el, idx) {
    const rawKey = el.id || el.name || el.getAttribute("aria-label") || el.getAttribute("placeholder");
    if (rawKey && rawKey.trim()) return rawKey.trim().slice(0, 60);
    return `${el.tagName.toLowerCase()}_${idx}`;
  }

  function setNativeValue(el, val) {
    if (isContentEditableRoot(el)) {
      el.focus();
      el.innerText = val;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function snapshotForm() {
    if (isExcluded()) return;
    const fields = collectFields();
    const data = {};
    let hasSubstantial = false;
    fields.forEach((el, idx) => {
      const v = getFieldValue(el);
      if (v.length >= 8) {
        data[fieldKey(el, idx)] = v;
        hasSubstantial = true;
      }
    });
    if (!hasSubstantial) return;

    const key = getPageKey();
    chrome.storage.local.get("fvDrafts", ({ fvDrafts = {} }) => {
      fvDrafts[key] = { url: location.href, title: document.title, fields: data, at: Date.now() };
      const keys = Object.keys(fvDrafts);
      if (keys.length > 120) {
        keys.sort((a, b) => fvDrafts[a].at - fvDrafts[b].at)
          .slice(0, keys.length - 120)
          .forEach((k) => delete fvDrafts[k]);
      }
      chrome.storage.local.set({ fvDrafts });
    });
  }

  function showBanner({ text, actionLabel, onAction }) {
    bannerHost?.remove();
    bannerHost = document.createElement("div");
    bannerHost.id = "formvault-banner-host";
    const sh = bannerHost.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `.bar{position:fixed;bottom:20px;left:20px;z-index:2147483647;background:#0F172A;color:#F8FAFC;` +
      `font:600 12.5px -apple-system,BlinkMacSystemFont,sans-serif;padding:9px 14px;border-radius:9999px;` +
      `box-shadow:0 12px 32px rgba(0,0,0,0.34);display:flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,0.12);}` +
      `button{border:none;border-radius:9999px;padding:4px 11px;font-weight:700;cursor:pointer;font-size:11.5px;}` +
      `.go{background:#10B981;color:#052E16;} .no{background:transparent;color:#94A3B8;padding:2px 6px;}`;

    const bar = document.createElement("div");
    bar.className = "bar";
    const span = document.createElement("span");
    span.textContent = text;
    const go = document.createElement("button");
    go.className = "go";
    go.textContent = actionLabel;
    go.addEventListener("click", () => {
      onAction();
      bannerHost?.remove();
      bannerHost = null;
    });
    const no = document.createElement("button");
    no.className = "no";
    no.textContent = "✕";
    no.addEventListener("click", () => {
      bannerHost?.remove();
      bannerHost = null;
    });

    bar.append(span, go, no);
    sh.append(style, bar);
    document.documentElement.appendChild(bannerHost);
  }

  function checkAndOfferRestore() {
    if (isExcluded()) return;
    const key = getPageKey();
    chrome.storage.local.get("fvDrafts", ({ fvDrafts = {} }) => {
      const saved = fvDrafts[key];
      if (!saved || !Object.keys(saved.fields || {}).length) return;
      const fields = collectFields();
      if (!fields.length || fields.some((f) => getFieldValue(f).length > 15)) return;
      if (lastBannerKey === key && bannerHost?.isConnected) return;
      lastBannerKey = key;

      showBanner({
        text: "FormVault saved draft available",
        actionLabel: "Restore",
        onAction: () => {
          const currentFields = collectFields();
          currentFields.forEach((el, idx) => {
            const k = fieldKey(el, idx);
            if (saved.fields[k]) setNativeValue(el, saved.fields[k]);
          });
        }
      });
    });
  }

  document.addEventListener("input", (e) => {
    const target = resolveEditableTarget(e.target);
    if (!isSafeField(target)) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(snapshotForm, 1000);
  }, true);

  document.addEventListener("submit", () => {
    clearTimeout(saveTimer);
    const key = getPageKey();
    chrome.storage.local.get("fvDrafts", ({ fvDrafts = {} }) => {
      const prev = fvDrafts[key];
      if (!prev) return;
      delete fvDrafts[key];
      chrome.storage.local.set({ fvDrafts }, () => {
        showBanner({
          text: "Form submitted · draft cleared",
          actionLabel: "Undo",
          onAction: () => {
            chrome.storage.local.get("fvDrafts", (s) => {
              const next = s.fvDrafts || {};
              next[key] = prev;
              chrome.storage.local.set({ fvDrafts: next });
            });
          }
        });
        setTimeout(() => {
          if (bannerHost?.isConnected) {
            bannerHost.remove();
            bannerHost = null;
          }
        }, 5000);
      });
    });
  }, true);

  // SPA navigation & modal form detection
  const onRouteChange = () => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      lastBannerKey = "";
      bannerHost?.remove();
      bannerHost = null;
      setTimeout(checkAndOfferRestore, 400);
    }
  };
  window.addEventListener("popstate", onRouteChange);
  window.addEventListener("hashchange", onRouteChange);
  setInterval(onRouteChange, 700);

  let modalTimer = null;
  const mo = new MutationObserver(() => {
    if (modalTimer) return;
    modalTimer = setTimeout(() => {
      modalTimer = null;
      checkAndOfferRestore();
    }, 600);
  });
  if (document.documentElement) {
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
