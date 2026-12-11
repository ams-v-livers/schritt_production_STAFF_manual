/* しゅりプロ 運営ポータル / 認証後に共有資料を読み込む */

// =====================================================
// 01 / 対応プラットフォーム・業務分類 ▽
// =====================================================
const PLATFORMS = ["TikTok LIVE", "IRIAM", "ミラティブ", "共通"];

const CATEGORIES = [
  {
    id: "scout",
    title: "スカウト・面談",
    description: "候補者の確認から面談まで"
  },
  {
    id: "invite",
    title: "事務所招待・入所",
    description: "所属登録と初回のご案内"
  },
  {
    id: "stream",
    title: "配信準備・初配信",
    description: "環境・設定・初配信の確認"
  },
  {
    id: "support",
    title: "配信サポート",
    description: "振り返りとトラブル対応"
  },
  {
    id: "event",
    title: "イベント",
    description: "参加条件・告知・進行管理"
  },
  {
    id: "leave",
    title: "退所・退会",
    description: "退所受付と必要な手続き"
  }
];

// =====================================================
// 02 / 資料管理の初期化 ▽
// =====================================================
function initOperationsSite(initialData) {
  "use strict";

  const data = JSON.parse(JSON.stringify(initialData));
  const $ = id => document.getElementById(id);
  const main = $("main");
  const editor = $("editor");

  const classNames = {
    "TikTok LIVE": "tiktok",
    IRIAM: "iriam",
    "ミラティブ": "mirrativ",
    "共通": "common"
  };

  const kindNames = {
    manual: "手順書",
    link: "外部リンク",
    file: "ファイル"
  };

  let lastListHash = "#library";
  let editId = null;
  let editLinks = [];
  let editAttachments = [];
  let imageSelection = [0, 0];
  let removeId = null;
  let uploadBusy = false;
  let toastTimer;

  // =====================================================
  // 03 / 共通処理・安全なURLの判定 ▽
  // =====================================================
  const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));

  const icon = name =>
    `<svg class="icon" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;

  const fmtDate = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "未設定"
      : date.toLocaleDateString("ja-JP", {
          timeZone: "Asia/Tokyo",
          year: "numeric",
          month: "2-digit",
          day: "2-digit"
        });
  };

  const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    `doc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const catName = id =>
    data.categories.find(category => category.id === id)?.title || "未分類";

  const safeUrl = (value, mode = "link") => {
    const raw = String(value || "").trim();

    if (!raw || /[\u0000-\u001f\u007f]/.test(raw)) return "";
    if (raw.startsWith("staff-file:")) return window.staffPortal.resolveFile(raw,mode);

    if (
      mode === "image" &&
      /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(raw)
    ) return raw;

    if (
      mode === "file" &&
      /^data:application\/octet-stream;base64,[A-Za-z0-9+/=]+$/i.test(raw)
    ) return raw;

    try {
      const url = new URL(raw, document.baseURI);

      if (
        url.username ||
        url.password ||
        /^data:|^javascript:|^vbscript:|^blob:/i.test(raw)
      ) return "";

      if (["https:", "http:"].includes(url.protocol)) return raw;

      if (
        url.protocol === "file:" &&
        !/^[a-z][a-z0-9+.-]*:/i.test(raw) &&
        !raw.startsWith("//")
      ) return raw;
    } catch {
      /* 不正なURLは表示しません。 */
    }

    return "";
  };

  // =====================================================
  // 04 / ページ遷移・ルーティング ▽
  // =====================================================
  function listHref(pf = "all", cat = "all", kind = "all") {
    const params = new URLSearchParams();

    if (pf !== "all") params.set("pf", pf);
    if (cat !== "all") params.set("cat", cat);
    if (kind !== "all") params.set("kind", kind);

    return "#library" + (params.toString() ? "?" + params.toString() : "");
  }

  function route() {
    const hash = location.hash || "#library";
    if (hash === "#tools/booth") return {type:"tool", id:"booth"};

    if (hash.startsWith("#doc/")) {
      try {
        return { type: "doc", id: decodeURIComponent(hash.slice(5)) };
      } catch {
        return { type: "doc", id: "" };
      }
    }

    const params = new URLSearchParams(hash.split("?")[1] || "");

    return {
      type: "list",
      pf: data.platforms.includes(params.get("pf")) ? params.get("pf") : "all",
      cat: data.categories.some(category => category.id === params.get("cat"))
        ? params.get("cat")
        : "all",
      kind: ["manual", "resources"].includes(params.get("kind"))
        ? params.get("kind")
        : "all"
    };
  }

  function navigate(hash) {
    closeMobileMenu();
    if (location.hash === hash) render(true);
    else location.hash = hash;
  }

  function toast(message) {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => {
      $("toast").hidden = true;
    }, 5500);
  }

  function statusBadge(documentData) {
    const isDraft = documentData.status === "draft";
    const label = isDraft
      ? "下書き"
      : documentData.kind === "manual" ? "運用中" : "参照資料";

    return `<span class="status ${isDraft ? "draft" : "ready"}">${label}</span>`;
  }

  function pfBadge(platform) {
    return `<span class="pf-tag ${classNames[platform] || "common"}">${esc(platform)}</span>`;
  }

  // =====================================================
  // 05 / サイドメニュー ▽
  // =====================================================
  function renderNav(currentRoute) {
    const currentDocument = currentRoute.type === "doc"
      ? data.documents.find(documentData => documentData.id === currentRoute.id)
      : null;

    const pf = currentDocument?.platform || currentRoute.pf || "all";
    const cat = currentDocument?.category || currentRoute.cat || "all";

    const navItems = [
      { id: "all", label: "すべての資料", icon: "grid" },
      { id: "manual", label: "手順書", icon: "file" },
      { id: "resources", label: "既存資料・リンク", icon: "link" }
    ];

    $("navigation").innerHTML = `
      <p class="nav-title">業務ツール</p>
      <a class="nav-link ${currentRoute.type === "tool" ? "active" : ""}" href="#tools/booth">
        ${icon("grid")}<span>BOOTH収益計算</span>
      </a>
      <p class="nav-title">資料を探す</p>
      ${navItems.map(item => {
        const active = currentRoute.type === "list" &&
          currentRoute.kind === item.id &&
          currentRoute.cat === "all";

        return `
          <a class="nav-link ${active ? "active" : ""}"
            href="${esc(listHref(pf, "all", item.id))}"
            ${active ? 'aria-current="page"' : ""}>
            ${icon(item.icon)}
            <span>${esc(item.label)}</span>
          </a>`;
      }).join("")}

      <p class="nav-title">業務から探す</p>
      ${data.categories.map((category, index) => `
        <a class="nav-link ${cat === category.id ? "active" : ""}"
          href="${esc(listHref(pf, category.id))}"
          ${cat === category.id ? 'aria-current="page"' : ""}>
          <span class="nav-step">0${index + 1}</span>
          <span>${esc(category.title)}</span>
        </a>
      `).join("")}
    `;
  }

  // =====================================================
  // 06 / 資料一覧の表示 ▽
  // =====================================================
  function renderLibrary(currentRoute) {
    lastListHash = listHref(currentRoute.pf, currentRoute.cat, currentRoute.kind);

    const documents = data.documents.filter(documentData =>
      (currentRoute.pf === "all" || documentData.platform === currentRoute.pf) &&
      (currentRoute.cat === "all" || documentData.category === currentRoute.cat) &&
      (
        currentRoute.kind === "manual"
          ? documentData.kind === "manual"
          : currentRoute.kind === "resources"
            ? documentData.kind !== "manual"
            : true
      )
    );

    const title = currentRoute.cat !== "all"
      ? catName(currentRoute.cat)
      : currentRoute.kind === "manual"
        ? "手順書一覧"
        : currentRoute.kind === "resources"
          ? "既存資料・リンク"
          : "運営資料室";

    document.title = title + " | しゅりプロ";
    $("header-context").textContent =
      currentRoute.pf === "all" ? "すべてのPF" : currentRoute.pf;

    const tabs = [
      { value: "all", label: "すべてのPF" },
      ...data.platforms.map(platform => ({ value: platform, label: platform }))
    ];

    const descriptions = [
      "リアル・VライバーのLIVE運営",
      "Vライバーの所属・配信運営",
      "ゲーム・エモモの配信運営"
    ];

    const topSections = currentRoute.cat === "all" && currentRoute.kind === "all"
      ? `
        <section class="platform-grid" aria-label="PF別の資料">
          ${data.platforms.slice(0, 3)
            .filter(platform => currentRoute.pf === "all" || currentRoute.pf === platform)
            .map(platform => {
              const index = data.platforms.indexOf(platform);
              const count = data.documents.filter(item => item.platform === platform).length;

              return `
                <a class="platform-card ${classNames[platform]}"
                  href="${esc(listHref(platform))}">
                  <div class="pf-card-top">
                    <span class="pf-letter">${["T", "I", "M"][index]}</span>
                    <span>${count} 資料</span>
                  </div>
                  <h2>${esc(platform)}</h2>
                  <p>${esc(descriptions[index])}</p>
                  <div class="pf-card-foot">
                    <span>運営マニュアル</span>${icon("book")}
                  </div>
                </a>`;
            }).join("")}
        </section>

        <section class="workflow-section">
          <div class="section-heading">
            <h2>業務から探す</h2>
            <span>スカウト → 所属 → 配信 → 退所</span>
          </div>

          <div class="workflow-grid">
            ${data.categories.map((category, index) => `
              <a class="workflow-card"
                href="${esc(listHref(currentRoute.pf, category.id))}">
                <span class="step-number">0${index + 1}</span>
                <span>
                  <strong>${esc(category.title)}</strong>
                  <small>${esc(category.description)}</small>
                </span>
              </a>
            `).join("")}
          </div>
        </section>`
      : "";

    const list = documents.length
      ? `
        <div class="document-list">
          <div class="list-head">
            <span>資料名</span><span>PF</span><span>状態</span><span>更新日</span>
          </div>

          ${documents.map(documentData => `
            <a class="document-row" href="#doc/${encodeURIComponent(documentData.id)}">
              <span class="doc-main">
                <span class="doc-symbol ${documentData.kind !== "manual" ? "resource" : ""}">
                  ${icon(
                    documentData.kind === "manual" ? "file"
                      : documentData.kind === "link" ? "link" : "paperclip"
                  )}
                </span>
                <span>
                  <strong>${esc(documentData.title)}</strong>
                  <small>${esc(documentData.summary || catName(documentData.category))}</small>
                  <small class="row-pf">
                    ${esc(documentData.platform)} · ${esc(catName(documentData.category))}
                  </small>
                </span>
              </span>
              ${pfBadge(documentData.platform)}
              ${statusBadge(documentData)}
              <span class="updated">${fmtDate(documentData.updatedAt)}</span>
            </a>
          `).join("")}
        </div>`
      : `
        <div class="empty-state">
          <h2>まだ資料がありません</h2>
          <p>このPF・業務の手順書や既存資料を追加できます。</p>
          <button class="button primary" data-action="add">資料を追加</button>
        </div>`;

    main.innerHTML = `
      <div class="page">
        <div class="page-heading">
          <div>
            <div class="eyebrow">OPERATIONS LIBRARY</div>
            <h1>${esc(title)}</h1>
            <p>スカウトから退所まで、必要な手順と資料をひとつに。</p>
          </div>
          <button class="button primary" data-action="add">
            ${icon("plus")}資料を追加
          </button>
        </div>

        <nav class="tabs" aria-label="PFを選択">
          ${tabs.map(tab => `
            <a class="tab ${currentRoute.pf === tab.value ? "active" : ""}"
              href="${esc(listHref(tab.value, currentRoute.cat, currentRoute.kind))}"
              ${currentRoute.pf === tab.value ? 'aria-current="page"' : ""}>
              ${tab.value === "all"
                ? ""
                : `<span class="pf-dot ${classNames[tab.value]}"></span>`}
              ${esc(tab.label)}
            </a>
          `).join("")}
        </nav>

        ${topSections}

        ${currentRoute.cat !== "all" ? `
          <a class="button small secondary filter-reset"
            href="${esc(listHref(currentRoute.pf, "all", currentRoute.kind))}">
            業務の絞り込みを解除
          </a>
        ` : ""}

        <section>
          <div class="section-heading">
            <h2>資料一覧 <span class="count">${documents.length}</span></h2>
            <button class="text-button" data-action="add-link">
              ${icon("link")}既存資料を登録
            </button>
          </div>
          ${list}
        </section>
      </div>
    `;
  }

  // =====================================================
  // 07 / 資料本文・画像・リンクの表示 ▽
  // =====================================================
  function richText(text) {
    return esc(text).replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  }

  function renderContent(source) {
    const html = [];
    const headings = [];

    let paragraph = [];
    let list = [];
    let listTag = "";

    function flushParagraph() {
      if (paragraph.length) {
        html.push(`<p>${richText(paragraph.join("\n"))}</p>`);
        paragraph = [];
      }
    }

    function flushList() {
      if (list.length) {
        html.push(
          `<${listTag}>${list.map(text => `<li>${richText(text)}</li>`).join("")}</${listTag}>`
        );
        list = [];
        listTag = "";
      }
    }

    for (const line of String(source || "").replace(/\r\n/g, "\n").split("\n")) {
      const heading = /^(#{2,3})\s+(.+)$/.exec(line);
      const image = /^!\[([^\]]*)\]\((.+)\)\s*$/.exec(line);
      const bullet = /^(?:[-*]\s+|\d+[.)]\s+)(.+)$/.exec(line);

      if (heading) {
        flushParagraph();
        flushList();

        const id = "section-" + (headings.length + 1);
        const level = heading[1].length;

        headings.push({ id, title: heading[2], level });
        html.push(`<h${level} id="${id}">${richText(heading[2])}</h${level}>`);
      } else if (image) {
        flushParagraph();
        flushList();

        const src = safeUrl(image[2], "image");
        const alt = image[1] || "手順の参考画像";

        html.push(src ? `
          <figure class="manual-figure">
            <button class="manual-image" data-action="zoom"
              data-src="${esc(src)}" data-alt="${esc(alt)}"
              aria-label="${esc(alt)}を拡大">
              <img src="${esc(src)}" alt="${esc(alt)}"
                loading="lazy" decoding="async">
            </button>
            <figcaption>
              <span>${esc(alt)}</span>
              <span class="zoom-hint">クリックして拡大</span>
            </figcaption>
          </figure>
        ` : `<p class="image-fallback">画像のURLを確認してください：${esc(alt)}</p>`);
      } else if (bullet) {
        flushParagraph();

        const tag = /^\d/.test(line) ? "ol" : "ul";
        if (listTag && listTag !== tag) flushList();

        listTag = tag;
        list.push(bullet[1]);
      } else if (line.startsWith("> ")) {
        flushParagraph();
        flushList();
        html.push(`<blockquote>${richText(line.slice(2))}</blockquote>`);
      } else if (!line.trim()) {
        flushParagraph();
        flushList();
      } else {
        flushList();
        paragraph.push(line);
      }
    }

    flushParagraph();
    flushList();

    return { html: html.join(""), headings };
  }

  function resourceHtml(link) {
    const url = safeUrl(link.url);

    if (!url) {
      return `<p class="subtle">登録されたURLを確認してください：${esc(link.title)}</p>`;
    }

    let name = "";
    try {
      name = new URL(url, document.baseURI).hostname || "登録ファイル";
    } catch {
      /* 相対パス */
    }

    return `
      <a class="resource-link" href="${esc(url)}"
        target="_blank" rel="noopener noreferrer">
        <div>
          <b>${esc(link.title)}</b>
          <small>${esc(name)}</small>
        </div>
        ${icon("external")}
      </a>`;
  }

  // =====================================================
  // 08 / 資料詳細画面 ▽
  // =====================================================
  function renderDocument(currentRoute) {
    const documentData = data.documents.find(item => item.id === currentRoute.id);

    if (!documentData) {
      document.title = "資料が見つかりません | しゅりプロ";
      $("header-context").textContent = "";
      main.innerHTML = `
        <div class="page">
          <div class="empty-state">
            <h1>資料が見つかりません</h1>
            <p>資料が削除されたか、アクセスできない可能性があります。</p>
            <a class="button secondary" href="#library">資料一覧へ戻る</a>
          </div>
        </div>`;
      return;
    }

    document.title = documentData.title + " | しゅりプロ";
    $("header-context").textContent =
      documentData.platform + " / " + catName(documentData.category);

    const content = renderContent(documentData.content);
    const links = documentData.links || [];
    const attachments = documentData.attachments || [];

    const attachmentHtml = attachments.map(file => {
      const url = safeUrl(file.data || file.url, "file");

      return url
        ? `
          <a class="resource-link" href="${esc(url)}" download="${esc(file.filename)}">
            <div>
              <b>${esc(file.filename)}</b>
              <small>${(Number(file.size || 0) / 1024 / 1024).toFixed(2)} MB</small>
            </div>
            ${icon("download")}
          </a>`
        : `<p class="subtle">${esc(file.filename)}：ファイルのパスを確認してください。</p>`;
    }).join("");

    main.innerHTML = `
      <div class="reader-page">
        <div class="reader-navigation">
          <div class="breadcrumbs">
            <a href="${esc(lastListHash)}">資料一覧</a>
            <span>${esc(documentData.platform)}</span>
            <span>${esc(catName(documentData.category))}</span>
          </div>

          <div class="reader-actions">
            <button class="button secondary small" data-action="edit"
              data-id="${esc(documentData.id)}">
              ${icon("edit")}資料を編集
            </button>
            <button class="button secondary small" data-action="delete"
              data-id="${esc(documentData.id)}">削除</button>
          </div>
        </div>

        <div class="reader-layout">
          <article class="reader-document" aria-labelledby="document-title">
            <header class="reader-header">
              <div class="reader-tags">
                ${pfBadge(documentData.platform)}
                ${statusBadge(documentData)}
                <span class="subtle">${esc(kindNames[documentData.kind] || "手順書")}</span>
              </div>

              <h1 id="document-title">${esc(documentData.title)}</h1>
              ${documentData.summary
                ? `<p class="summary">${esc(documentData.summary)}</p>`
                : ""}

              <p class="reader-meta">
                ${esc(catName(documentData.category))}　／　更新 ${fmtDate(documentData.updatedAt)}
              </p>
            </header>

            ${documentData.status === "draft" ? `
              <div class="draft-note">
                ${icon("edit")}
                <div>
                  <b>この資料は下書きです</b>
                  <p>現行ルールとPF向け資料を確認し、内容を更新してから運用してください。</p>
                </div>
              </div>
            ` : ""}

            <div class="manual-body">
              ${content.html ||
                '<p class="subtle">本文は未登録です。「資料を編集」から手順と画像を追加できます。</p>'}
            </div>

            <section class="resources-section">
              <h2>${icon("link")}関連する既存資料</h2>
              ${links.length
                ? links.map(resourceHtml).join("")
                : '<p class="subtle">リンクは未登録です。</p>'}
              <p class="source-note">
                外部資料は元のサイトで開きます。
                閲覧には元の資料のアクセス権限が必要です。
              </p>
            </section>

            <section class="resources-section">
              <h2>${icon("paperclip")}添付ファイル</h2>
              ${attachmentHtml || '<p class="subtle">添付ファイルはありません。</p>'}
            </section>
          </article>

          <aside class="reader-aside" aria-label="この資料の目次">
            ${content.headings.length ? `
              <div class="toc-box">
                <h2>この資料の目次</h2>
                <div class="toc-list">
                  ${content.headings.map(heading => `
                    <button class="toc-button ${heading.level === 3 ? "sub" : ""}"
                      data-action="scroll-section" data-section="${heading.id}">
                      ${esc(heading.title)}
                    </button>
                  `).join("")}
                </div>
              </div>
            ` : ""}
            <p class="aside-note">
              本文中の画像をクリックすると、拡大して確認できます。
            </p>
          </aside>
        </div>

        <div class="reader-bottom">
          <a class="button secondary" href="${esc(lastListHash)}">資料一覧へ戻る</a>
        </div>
      </div>
    `;
  }

  // =====================================================
  // 09 / 画面の切替・業務ツール ▽
  // =====================================================
  function render(focus = false) {
    if (location.hash === "#main") {
      main.focus();
      return;
    }

    const currentRoute = route();
    renderNav(currentRoute);

    if (currentRoute.type === "tool") {
      document.title = "BOOTH収益計算 | しゅりプロ";
      $("header-context").textContent = "業務ツール";
      main.innerHTML = '<div class="page"><h1>BOOTH / グッズ販売・収益計算</h1><iframe id="booth-frame" title="BOOTH収益計算" sandbox="allow-scripts allow-modals" referrerpolicy="no-referrer"></iframe></div>';
      window.staffPortal.calculator($("booth-frame"));
    } else if (currentRoute.type === "doc") {
      main.textContent = "資料を読み込んでいます…";
      const doc = data.documents.find(d => d.id === currentRoute.id);
      Promise.resolve(doc && window.staffPortal.prepareDocument(doc)).then(() => {
        if (route().type === "doc" && route().id === currentRoute.id) renderDocument(currentRoute);
      });
    } else renderLibrary(currentRoute);

    if (focus) {
      window.scrollTo({ top: 0, behavior: "instant" });
      main.focus({ preventScroll: true });
    }
  }

  function openDialog(dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  function closeMobileMenu() {
    $("sidebar").classList.remove("mobile-open");
    $("mobile-shade").hidden = true;
    $("nav-open").setAttribute("aria-expanded", "false");
  }

  $("nav-open").addEventListener("click", () => {
    $("sidebar").classList.add("mobile-open");
    $("mobile-shade").hidden = false;
    $("nav-open").setAttribute("aria-expanded", "true");
    $("nav-close").focus();
  });

  $("nav-close").addEventListener("click", () => {
    closeMobileMenu();
    $("nav-open").focus();
  });

  $("mobile-shade").addEventListener("click", closeMobileMenu);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && $("sidebar").classList.contains("mobile-open")) {
      closeMobileMenu();
      $("nav-open").focus();
    }
  });

  $("sidebar").addEventListener("click", event => {
    if (event.target.closest("a")) closeMobileMenu();
  });

  window.addEventListener("hashchange", () => {
    closeMobileMenu();
    render(true);
  });

  // =====================================================
  // 10 / 資料編集フォーム ▽
  // =====================================================
  function renderEditorLinks() {
    $("editor-links").innerHTML = editLinks.map((link, index) => `
      <div class="link-input-row" data-link-index="${index}">
        <input required maxlength="180" placeholder="資料名"
          aria-label="リンク${index + 1}の資料名"
          data-link-field="title" value="${esc(link.title)}">
        <input required type="url" placeholder="https://…"
          aria-label="リンク${index + 1}のURL"
          data-link-field="url" value="${esc(link.url)}">
        <button type="button" class="remove-link" data-remove-link="${index}"
          aria-label="リンク${index + 1}を取り消す">
          ${icon("close")}
        </button>
      </div>
    `).join("");
  }

  $("editor-links").addEventListener("input", event => {
    const field = event.target.dataset.linkField;

    if (field) {
      const index = Number(event.target.closest("[data-link-index]").dataset.linkIndex);
      editLinks[index][field] = event.target.value;
    }
  });

  $("editor-links").addEventListener("click", event => {
    const button = event.target.closest("[data-remove-link]");

    if (button) {
      editLinks.splice(Number(button.dataset.removeLink), 1);
      renderEditorLinks();
    }
  });

  $("add-editor-link").addEventListener("click", () => {
    editLinks.push({ title: "", url: "" });
    renderEditorLinks();
    $("editor-links").lastElementChild?.querySelector("input")?.focus();
  });

  function renderEditorAttachments() {
    $("editor-attachments").innerHTML = editAttachments.map((file, index) => `
      <div class="attachment-edit">
        ${icon("paperclip")}
        <span>
          ${esc(file.filename)}
          <small>${(Number(file.size || 0) / 1024 / 1024).toFixed(2)} MB</small>
        </span>
        <button type="button" class="remove-link" data-remove-attachment="${index}"
          aria-label="${esc(file.filename)}を取り消す">
          ${icon("close")}
        </button>
      </div>
    `).join("");
  }

  $("editor-attachments").addEventListener("click", event => {
    const button = event.target.closest("[data-remove-attachment]");

    if (button && !uploadBusy) {
      editAttachments.splice(Number(button.dataset.removeAttachment), 1);
      renderEditorAttachments();
    }
  });

  function editorError(message) {
    $("editor-error").textContent = message;
    $("editor-error").hidden = false;
  }

  function startEditor(id = null, kind = "manual") {
    const currentRoute = route();
    const existing = id ? data.documents.find(item => item.id === id) : null;
    const current = currentRoute.type === "doc"
      ? data.documents.find(item => item.id === currentRoute.id)
      : null;

    const documentData = existing || {
      title: "",
      platform: current?.platform ||
        (currentRoute.pf !== "all" && currentRoute.pf) ||
        data.platforms[0],
      category: current?.category ||
        (currentRoute.cat !== "all" && currentRoute.cat) ||
        data.categories[0].id,
      kind,
      status: "draft",
      summary: "",
      content: "",
      links: [],
      attachments: []
    };

    editId = existing?.id || null;
    editLinks = JSON.parse(JSON.stringify(documentData.links || []));
    editAttachments = JSON.parse(JSON.stringify(documentData.attachments || []));

    $("editor-title").textContent = existing ? "資料を編集" : "資料を追加";
    $("edit-title").value = documentData.title;

    $("edit-platform").innerHTML = data.platforms.map(platform =>
      `<option value="${esc(platform)}">${esc(platform)}</option>`
    ).join("");

    $("edit-category").innerHTML = data.categories.map(category =>
      `<option value="${esc(category.id)}">${esc(category.title)}</option>`
    ).join("");

    for (const key of ["platform", "category", "kind", "status", "summary", "content"]) {
      $("edit-" + key).value = documentData[key] || "";
    }

    $("editor-error").hidden = true;
    renderEditorLinks();
    renderEditorAttachments();
    openDialog(editor);
  }

  function endEditor() {
    if (!uploadBusy) closeDialog(editor);
  }

  $("editor-close").addEventListener("click", endEditor);
  $("editor-cancel").addEventListener("click", endEditor);

  editor.addEventListener("cancel", event => {
    if (uploadBusy) event.preventDefault();
  });

  // =====================================================
  // 11 / 画像・ファイルの登録 ▽
  // =====================================================
  function setUploadBusy(on) {
    uploadBusy = on;
    $("apply-edit").disabled = on;
    $("insert-image-file").disabled = on;
    $("insert-attachment").disabled = on;
    $("insert-image-url").disabled = on;
    $("editor-close").disabled = on;
    $("editor-cancel").disabled = on;
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("ファイルを読み込めませんでした。"));
      reader.readAsDataURL(file);
    });
  }

  function rememberSelection() {
    imageSelection = [
      $("edit-content").selectionStart,
      $("edit-content").selectionEnd
    ];
  }

  for (const eventName of ["keyup", "click", "select", "blur"]) {
    $("edit-content").addEventListener(eventName, rememberSelection);
  }

  function insertAtCursor(value) {
    const input = $("edit-content");
    const [start, end] = imageSelection;
    const addition = "\n\n" + value + "\n\n";

    input.value = input.value.slice(0, start) + addition + input.value.slice(end);

    const cursor = start + addition.length;
    imageSelection = [cursor, cursor];

    input.focus();
    input.setSelectionRange(cursor, cursor);
  }

  function cleanAlt(text) {
    return String(text)
      .replace(/[\[\]()\\\r\n]/g, " ")
      .trim()
      .slice(0, 240) || "手順の参考画像";
  }

  $("insert-image-file").addEventListener("change", async event => {
    if (uploadBusy) return;

    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    setUploadBusy(true);
    $("editor-error").hidden = true;

    try {
      if (files.some(file =>
        !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
      )) {
        throw new Error("PNG・JPEG・WebP・GIFの画像を選択してください。1枚5MBまでです。");
      }

      const images = [];

      for (const file of files) {
        images.push(`![${cleanAlt(file.name)}](${await readFile(file)})`);
      }

      const addition = images.join("\n\n");

      if ($("edit-content").value.length + addition.length > 12000000) {
        throw new Error("本文と画像の合計が大きすぎます。画像URL・相対パスで挿入してください。");
      }

      insertAtCursor(addition);
      toast("本文に画像を挿入しました。");
    } catch (error) {
      editorError(error.message);
    } finally {
      setUploadBusy(false);
    }
  });

  $("insert-image-url").addEventListener("click", () => {
    rememberSelection();
    $("image-url-value").value = "";
    $("image-url-alt").value = "";
    $("image-url-error").hidden = true;
    openDialog($("image-url-dialog"));
  });

  $("image-url-cancel").addEventListener("click", () => {
    closeDialog($("image-url-dialog"));
  });

  $("image-url-form").addEventListener("submit", event => {
    event.preventDefault();

    const raw = $("image-url-value").value.trim();
    const src = safeUrl(raw, "image");

    if (!src || /[\r\n]/.test(raw)) {
      $("image-url-error").textContent =
        "画像の直接URL、または ./images/ファイル名.png のような相対パスを指定してください。";
      $("image-url-error").hidden = false;
      return;
    }

    closeDialog($("image-url-dialog"));
    insertAtCursor(`![${cleanAlt($("image-url-alt").value)}](${src})`);
  });

  $("insert-attachment").addEventListener("change", async event => {
    if (uploadBusy) return;

    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    setUploadBusy(true);
    $("editor-error").hidden = true;

    try {
      const allowed = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv"];

      if (files.some(file =>
        !allowed.includes(file.name.split(".").pop().toLowerCase()) ||
        file.size > 10 * 1024 * 1024 ||
        !file.size
      )) {
        throw new Error("10MB以下のPDF・Office文書・テキスト・CSVを選択してください。");
      }

      const added = [];

      for (const file of files) {
        const value = await readFile(file);

        added.push({
          id: uid(),
          filename: file.name,
          size: file.size,
          data: "data:application/octet-stream;base64," +
            value.slice(value.indexOf(",") + 1)
        });
      }

      if (JSON.stringify(editAttachments.concat(added)).length > 30000000) {
        throw new Error(
          "添付の合計が大きすぎます。Googleドライブなどへのリンク登録を利用してください。"
        );
      }

      editAttachments.push(...added);
      renderEditorAttachments();
    } catch (error) {
      editorError(error.message);
    } finally {
      setUploadBusy(false);
    }
  });

  // =====================================================
  // 12 / 資料の保存 ▽
  // =====================================================
  $("editor-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (uploadBusy) return;

    const title = $("edit-title").value.trim();

    if (!title) {
      editorError("資料名を入力してください。");
      return;
    }

    if (editLinks.some(link =>
      !link.title.trim() ||
      !/^https?:\/\//i.test(link.url.trim()) ||
      !safeUrl(link.url)
    )) {
      editorError("リンクの資料名と、http・httpsで始まるURLを確認してください。");
      return;
    }

    const documentData = {
      id: editId || uid(),
      title,
      platform: $("edit-platform").value,
      category: $("edit-category").value,
      kind: $("edit-kind").value,
      status: $("edit-status").value,
      summary: $("edit-summary").value.trim(),
      content: $("edit-content").value,
      links: editLinks.map(link => ({
        title: link.title.trim(),
        url: link.url.trim()
      })),
      attachments: editAttachments,
      updatedAt: new Date().toISOString()
    };

    setUploadBusy(true);
    try {
      const saved = await window.staffPortal.saveDocument(documentData);
      const index = data.documents.findIndex(item => item.id === saved.id);
      if (index >= 0) data.documents[index] = saved;
      else data.documents.push(saved);
      closeDialog(editor);
      navigate("#doc/" + encodeURIComponent(saved.id));
      toast("共有資料を保存しました。");
    } catch (error) {
      editorError(error.message);
    } finally {
      setUploadBusy(false);
    }
  });

  // =====================================================
  // 13 / 操作ボタン・画像表示・削除 ▽
  // =====================================================
  document.addEventListener("click", event => {
    const target = event.target.closest("[data-action]");
    if (!target) return;

    const action = target.dataset.action;

    if (action === "add") startEditor();
    if (action === "add-link") startEditor(null, "link");
    if (action === "edit") startEditor(target.dataset.id);


    if (action === "zoom") {
      const src = safeUrl(target.dataset.src, "image");
      if (!src) return;

      $("large-image").src = src;
      $("large-image").alt = target.dataset.alt || "参考画像";
      $("image-title").textContent = target.dataset.alt || "画像の拡大表示";
      $("image-caption").textContent = target.dataset.alt || "";

      openDialog($("image-viewer"));
    }

    if (action === "scroll-section") {
      const heading = $(target.dataset.section);

      if (heading) {
        heading.scrollIntoView({ behavior: "smooth", block: "start" });
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    }

    if (action === "delete") {
      removeId = target.dataset.id;

      const documentData = data.documents.find(item => item.id === removeId);
      if (!documentData) return;

      $("delete-description").textContent =
        "「" + documentData.title + "」を資料一覧から削除します。";

      openDialog($("delete-dialog"));
    }
  });

  $("image-close").addEventListener("click", () => {
    closeDialog($("image-viewer"));
  });

  $("delete-cancel").addEventListener("click", () => {
    removeId = null;
    closeDialog($("delete-dialog"));
  });

  $("delete-confirm").addEventListener("click", async () => {
    if (!removeId) return;
    const button = $("delete-confirm");
    button.disabled = true;
    try {
      await window.staffPortal.deleteDocument(removeId);
      data.documents = data.documents.filter(item => item.id !== removeId);
      closeDialog($("delete-dialog"));
      removeId = null;
      navigate(lastListHash);
      toast("共有資料を削除しました。");
    } catch(error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  });

  main.addEventListener("error", event => {
    if (event.target.tagName !== "IMG") return;

    const figure = event.target.closest("figure");
    if (!figure) return;

    const alt = event.target.alt;

    figure.innerHTML = `
      <div class="image-fallback">
        画像を読み込めませんでした。画像のURL・パスとアクセス権限を確認してください。
      </div>
      <figcaption>${esc(alt)}</figcaption>
    `;
  }, true);


  render();
}

export function initStaffLibrary(documents) {
  return initOperationsSite({name:"しゅりプロ 運営ポータル",platforms:PLATFORMS,categories:CATEGORIES,documents});
}
