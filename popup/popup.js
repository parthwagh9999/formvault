const $ = (id) => document.getElementById(id);
let activeHost = "";
let shredArmed = false;
let shredTimer = null;

function toast(m) {
  const t = $("toast");
  t.textContent = m;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1600);
}

function sanitizeHttpUrl(url) {
  try {
    const u = new URL((url || "").trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

async function renderExclusionUi() {
  const { fvExcluded = [] } = await chrome.storage.local.get("fvExcluded");
  const list = Array.isArray(fvExcluded) ? fvExcluded : [];
  if (activeHost) {
    const isExcl = list.includes(activeHost);
    $("excludeBtn").textContent = isExcl ? `Include ${activeHost}` : `Exclude ${activeHost}`;
    $("excludeBtn").classList.toggle("btn-primary", isExcl);
  } else {
    $("excludeBtn").textContent = "Exclude Current Site";
  }
  $("resetExclBtn").textContent = list.length ? `Reset Excl (${list.length})` : "Reset Exclusions";
}

async function render() {
  await renderExclusionUi();
  const { fvDrafts = {} } = await chrome.storage.local.get("fvDrafts");
  const q = ($("searchInp").value || "").trim().toLowerCase();
  const list = $("draftList");
  list.textContent = "";

  const items = Object.entries(fvDrafts)
    .filter(([, d]) => !q || `${d.title || ""} ${d.url || ""} ${Object.values(d.fields || {}).join(" ")}`.toLowerCase().includes(q))
    .sort((a, b) => b[1].at - a[1].at);

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = q
      ? "No matching drafts."
      : "Type in any form or rich editor to auto-save a local recovery draft.";
    list.appendChild(empty);
    return;
  }

  items.forEach(([k, d]) => {
    const row = document.createElement("div");
    row.className = "list-item";

    const info = document.createElement("div");
    info.className = "truncate";
    info.style.flex = "1";
    info.style.cursor = "pointer";
    info.title = "Click to copy all fields";

    const cnt = Object.keys(d.fields || {}).length;
    const tDiv = document.createElement("div");
    tDiv.style.fontWeight = "600";
    tDiv.className = "truncate";
    tDiv.textContent = d.title || d.url;

    const mDiv = document.createElement("div");
    mDiv.style.cssText = "font-size:11px;color:var(--muted)";
    mDiv.textContent = `${cnt} field(s) · ${new Date(d.at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;

    info.append(tDiv, mDiv);
    info.addEventListener("click", async () => {
      const md = Object.entries(d.fields).map(([fk, v]) => `### ${fk}\n${v}`).join("\n\n");
      await navigator.clipboard.writeText(md);
      toast("Copied full form draft!");
    });

    const acts = document.createElement("div");
    acts.className = "row";
    acts.style.gap = "3px";

    const safeUrl = sanitizeHttpUrl(d.url);
    if (safeUrl) {
      const openBtn = document.createElement("button");
      openBtn.className = "btn btn-ghost";
      openBtn.textContent = "↗";
      openBtn.title = "Open URL";
      openBtn.style.padding = "2px 6px";
      openBtn.addEventListener("click", () => chrome.tabs.create({ url: safeUrl }));
      acts.appendChild(openBtn);
    }

    const rm = document.createElement("button");
    rm.className = "btn btn-ghost";
    rm.textContent = "×";
    rm.title = "Delete draft";
    rm.style.padding = "2px 6px";
    rm.addEventListener("click", async () => {
      const store = await chrome.storage.local.get("fvDrafts");
      const next = store.fvDrafts || {};
      delete next[k];
      await chrome.storage.local.set({ fvDrafts: next });
      render();
    });

    acts.appendChild(rm);
    row.append(info, acts);
    list.appendChild(row);
  });
}

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && /^https?:/i.test(tab.url)) {
    try { activeHost = new URL(tab.url).hostname.replace(/^www\./, ""); } catch {}
  }
  render();
})();

$("searchInp").addEventListener("input", render);

$("excludeBtn").addEventListener("click", async () => {
  if (!activeHost) return toast("Open an http/https site first");
  const { fvExcluded = [] } = await chrome.storage.local.get("fvExcluded");
  const list = Array.isArray(fvExcluded) ? fvExcluded : [];
  const next = list.includes(activeHost) ? list.filter((x) => x !== activeHost) : [...list, activeHost];
  await chrome.storage.local.set({ fvExcluded: next });
  toast(next.includes(activeHost) ? `Excluded ${activeHost}` : `Included ${activeHost}`);
  render();
});

$("resetExclBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ fvExcluded: [] });
  toast("Domain exclusions reset");
  render();
});

$("clearBtn").addEventListener("click", async () => {
  if (!shredArmed) {
    shredArmed = true;
    $("clearBtn").textContent = "Confirm Shred All?";
    clearTimeout(shredTimer);
    shredTimer = setTimeout(() => {
      shredArmed = false;
      $("clearBtn").textContent = "Shred All";
    }, 3000);
    return;
  }
  shredArmed = false;
  clearTimeout(shredTimer);
  $("clearBtn").textContent = "Shred All";
  await chrome.storage.local.set({ fvDrafts: {} });
  toast("All local drafts shredded");
  render();
});
