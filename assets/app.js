const levels = ["n5", "n4", "n3", "n2", "n1"];
const cache = new Map();
const view = document.querySelector("#view");
let preserveSearch = false;
const terms = [
  ["V", "动词。后面会标出辞书形、ない形、た形等活用。"],
  ["イA", "い形容词。例如「高い」「楽しい」。"],
  ["ナA", "な形容词。例如「静かだ」「便利だ」。"],
  ["N", "名词。例如「学生」「予定」「雨」。"],
  ["文", "句子。不只是单词，而是带有主语和谓语的句子或分句。"],
];

const vscodeApi = window.KOTOBALAB_HOST === "vscode" ? acquireVsCodeApi() : null;
let memoryUrl = "/";
if (window.KOTOBALAB_HOST) document.documentElement.dataset.host = window.KOTOBALAB_HOST;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function dataUrl(file) {
  const base = String(window.KOTOBALAB_DATA_BASE || "/data").replace(/\/$/, "");
  return `${base}/${file}`;
}
function pageUrl() {
  return window.KOTOBALAB_HOST === "vscode" ? new URL(memoryUrl, "http://kotobalab.local") : new URL(location.href);
}
async function load(url) {
  if (!cache.has(url)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url);
    cache.set(url, response.json());
  }
  return cache.get(url);
}
function route() {
  return pageUrl().pathname.split("/").filter(Boolean);
}
function go(href) {
  if (window.KOTOBALAB_HOST === "vscode") {
    memoryUrl = href;
    render();
    return;
  }
  history.pushState({}, "", href);
  render();
}
function pager(prev, next, prevLabel, nextLabel) {
  const link = (item, label) => item?.href ? `<a href="${esc(item.href)}"><small>${label}</small><strong>${esc(item.title || "")}</strong></a>` : "<span></span>";
  return `<nav class="pager">${link(prev, prevLabel)}${link(next, nextLabel)}</nav>`;
}
function groups(items, query) {
  const text = query.trim().toLowerCase();
  const matched = text ? items.filter((item) => JSON.stringify(item).toLowerCase().includes(text)) : items;
  return levels.map((level) => [level, matched.filter((item) => item.level === level)]).filter((entry) => entry[1].length);
}
function listShell(title, lede, query, body) {
  return `<section class="hero"><p class="kicker">KotobaLab</p><h1>${esc(title)}</h1><p class="lede">${esc(lede)}</p></section>
<div class="tools"><input type="search" value="${esc(query)}" placeholder="搜索" data-search><span class="result-count">${body ? "" : ""}</span></div>${body}`;
}

function renderHome(catalog) {
  view.className = "wrap";
  document.title = "KotobaLab";
  view.innerHTML = `<section class="hero"><p class="kicker">KotobaLab</p><h1>日语学习</h1><p class="lede">语法、阅读和单词都在本机。不播放线上音频，打开后不需要再联网。</p></section>
<div class="home-grid">
<a class="home-card" href="/grammar/"><span>语法</span><b>${catalog.grammar.length} 条</b><span>N5 到 N1 的句型、接续和例句</span></a>
<a class="home-card" href="/reading/"><span>阅读</span><b>${catalog.reading.length} 篇</b><span>短文、会话和理解题</span></a>
<a class="home-card" href="/vocabulary/"><span>单词</span><b>${catalog.vocabulary.length} 个</b><span>意思、例句、音调和日语要点</span></a>
</div>`;
}

function renderGrammarList(catalog, level, query) {
  view.className = "wrap";
  document.title = level ? `JLPT ${level.toUpperCase()} 语法` : "日语语法";
  const source = level ? catalog.grammar.filter((item) => item.level === level) : catalog.grammar;
  const blocks = groups(source, query).map(([id, list]) => `<section class="level-block lv-${id}"><h2><span class="pill">${id.toUpperCase()}</span><small>${list.length} 条</small></h2><div class="grid">${list.map((item) => `<a class="card" href="/grammar/${esc(item.slug)}/"><span class="pill">${id.toUpperCase()}</span><h3>${esc(item.title)}</h3><p class="zh">${esc(item.summary)}</p></a>`).join("")}</div></section>`).join("");
  view.innerHTML = listShell(level ? `JLPT ${level.toUpperCase()} 语法` : "日语语法", "按级别查看句型。点进词条看例句、接续和使用要点。", query, blocks || `<p class="empty">没有符合条件的语法。</p>`);
}

function renderReadingList(catalog, level, query) {
  view.className = "wrap";
  document.title = level ? `JLPT ${level.toUpperCase()} 阅读` : "日语阅读";
  const source = level ? catalog.reading.filter((item) => item.level === level) : catalog.reading;
  const blocks = groups(source, query).map(([id, list]) => `<section class="level-block lv-${id}"><h2><span class="pill">${id.toUpperCase()}</span><small>${list.length} 篇</small></h2><div class="grid">${list.map((item) => `<a class="card" href="/reading/${esc(item.slug)}/"><span class="pill">${id.toUpperCase()}</span> <span>${esc(item.formatLabel || "")}</span><h3>${esc(item.title)}</h3><p class="meta-line">${esc(item.time || "")}</p><p>${esc(item.excerpt || "")}</p></a>`).join("")}</div></section>`).join("");
  view.innerHTML = listShell(level ? `JLPT ${level.toUpperCase()} 阅读` : "日语阅读", "短文和会话都保存在本地。", query, blocks || `<p class="empty">没有符合条件的材料。</p>`);
}

function renderVocabularyList(catalog, level, query) {
  view.className = "wrap";
  document.title = level ? `JLPT ${level.toUpperCase()} 单词` : "日语单词";
  const source = level ? catalog.vocabulary.filter((item) => item.level === level) : catalog.vocabulary;
  const blocks = groups(source, query).map(([id, list]) => `<section class="level-block lv-${id}"><h2><span class="pill">${id.toUpperCase()}</span><small>${list.length} 个</small></h2><div class="grid">${list.map((item) => `<a class="card" href="/vocabulary/${esc(item.slug)}/"><span class="pill">${id.toUpperCase()}</span> <span>${esc(item.pos || "")}</span><h3 lang="ja">${esc(item.word)}</h3><p class="word-reading" lang="ja">${esc(item.reading)}</p><p class="zh">${esc(item.gloss)}</p></a>`).join("")}</div></section>`).join("");
  view.innerHTML = listShell(level ? `JLPT ${level.toUpperCase()} 单词` : "日语单词", "音调图保留在词条里。读音音频已去掉，以便离线使用。", query, blocks || `<p class="empty">没有符合条件的单词。</p>`);
}

function examplesHtml(examples) {
  return examples.map((example) => `<div class="example"><p lang="ja">${example.html}</p>${example.zh ? `<p class="zh">${esc(example.zh)}</p>` : ""}</div>`).join("");
}

function renderGrammar(item) {
  view.className = "wrap article";
  document.title = `${item.title}｜JLPT ${item.level.toUpperCase()} 语法`;
  const exampleSection = item.usages.length
    ? item.usages.map((usage, index) => `<div class="usage"><h3>用法 ${index + 1}　${esc(usage.title)}</h3>${usage.text ? `<p class="hint" lang="ja">${esc(usage.text)}</p>` : ""}${examplesHtml(usage.examples)}</div>`).join("")
    : examplesHtml(item.examples);
  view.innerHTML = `<header class="article-hero lv-${item.level}"><div class="kicker"><span class="pill">${item.level.toUpperCase()}</span></div><h1>${esc(item.title)}</h1><p class="step">一句话说明</p>${item.summaryJa ? `<p class="summary-jp" lang="ja">${esc(item.summaryJa)}</p>` : ""}${item.summaryZh ? `<p class="zh">${esc(item.summaryZh)}</p>` : ""}</header>
${item.examples.length ? `<section class="panel"><p class="step">第 1 步</p><h2>例句</h2><p class="hint">先看日文，再用中文确认意思。</p>${exampleSection}</section>` : ""}
${item.formation.length ? `<section class="panel"><p class="step">第 2 步</p><h2>接续</h2><p class="hint">V、イA、ナA、N、文是接续符号，不是要原样写进句子里的词。</p>${terms.map(([label, text]) => `<p class="hint"><b>${label}</b>　${esc(text)}</p>`).join("")}<div class="table-wrap"><table><thead><tr><th>种类</th><th>接续</th><th>例子</th></tr></thead><tbody>${item.formation.map((row) => `<tr>${row.map((cell) => `<td lang="ja">${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>` : ""}
${item.notes.length ? `<section class="panel"><p class="step">第 3 步</p><h2>使用要点</h2><ul class="notes">${item.notes.map((note) => `<li lang="ja">${note}</li>`).join("")}</ul></section>` : ""}
${item.similar.length ? `<section class="panel"><p class="step">相近</p><h2>意思或作用相近的语法</h2><div class="related">${item.similar.map((link) => `<a class="lv-${esc(link.level)}" href="${esc(link.href)}"><span><span class="pill">${esc(link.level.toUpperCase())}</span><h3>${esc(link.title)}</h3><p>${esc(link.text)}</p></span></a>`).join("")}</div></section>` : ""}
${item.readings.length ? `<section class="panel"><p class="step">阅读</p><h2>用到这个语法的文章</h2><div class="related">${item.readings.map((link) => `<a class="lv-${esc(link.level)}" href="${esc(link.href)}"><span><span class="pill">${esc(link.level.toUpperCase())}</span><h3>${esc(link.title)}</h3><p>${esc(link.text)}</p></span></a>`).join("")}</div></section>` : ""}
${pager(item.prev, item.next, "上一条", "下一条")}`;
}

function renderReading(item) {
  view.className = "wrap article";
  document.title = `${item.title}｜JLPT ${item.level.toUpperCase()} 阅读`;
  view.innerHTML = `<header class="article-hero lv-${item.level}"><div class="kicker"><span class="pill">${item.level.toUpperCase()}</span>${item.formatLabel ? `<span>${esc(item.formatLabel)}</span>` : ""}${item.time ? `<span>${esc(item.time)}</span>` : ""}</div><h1>${esc(item.title)}</h1></header>
<section class="panel"><p class="step">第 1 步</p><h2>阅读正文</h2><div class="passage-body" lang="ja">${item.passageHtml}</div></section>
${item.questions.length ? `<section class="panel" id="quiz"><p class="step">第 2 步</p><h2>确认理解</h2><p class="hint">点选你认为正确的选项。共 ${item.questions.length} 题</p>${item.questions.map((question) => `<fieldset class="question"><legend>${esc(question.number)}</legend><div class="reading-question-prompt">${question.promptHtml}</div>${question.choices.map((choice, index) => `<button type="button" class="choice" data-correct="${question.correctIndex}" data-index="${index}"><span>${index + 1}</span><span>${choice}</span></button>`).join("")}<p class="feedback" hidden></p></fieldset>`).join("")}</section>` : ""}
${item.grammar.length ? `<section class="panel"><p class="step">语法</p><h2>文中语法</h2><div class="related">${item.grammar.map((link) => `<a class="lv-${esc(link.level)}" href="${esc(link.href)}"><span class="pill">${esc(link.level.toUpperCase())}</span><h3>${esc(link.title)}</h3></a>`).join("")}</div></section>` : ""}
${item.kanji.length ? `<section class="panel"><p class="step">汉字</p><h2>文中汉字</h2>${item.kanji.map((kanji) => `<div class="kanji-row"><strong lang="ja">${esc(kanji.char)}</strong><span>${esc([kanji.on, kanji.kun].filter(Boolean).join(" · "))}</span><span class="zh">${esc(kanji.meaning || "")}</span></div>`).join("")}</section>` : ""}
${pager(item.prev, item.next, "上一篇", "下一篇")}`;
}

function renderVocabulary(item) {
  view.className = "wrap article";
  document.title = `${item.word}｜JLPT ${item.level.toUpperCase()} 单词`;
  view.innerHTML = `<header class="article-hero lv-${item.level}"><div class="meta"><span class="pill">${item.level.toUpperCase()}</span>${item.pos ? `<span>${esc(item.pos)}</span>` : ""}</div><h1 lang="ja">${item.headwordHtml}</h1><p class="reading" lang="ja">${esc(item.reading)}</p>${item.gloss ? `<p class="zh">${esc(item.gloss)}</p>` : ""}${item.detail ? `<p class="zh">${esc(item.detail)}</p>` : ""}${item.pitch ? `<div class="audio-row">${item.pitch}</div>` : ""}</header>
${item.senses.length ? `<section class="panel"><p class="step">意思</p><h2>这个词的意思</h2>${item.senses.map((sense) => `<div class="sense"><h3 lang="ja">${sense.titleHtml}</h3>${sense.texts.map((text) => `<p class="zh">${esc(text)}</p>`).join("")}</div>`).join("")}</section>` : ""}
${item.examples.length ? `<section class="panel"><p class="step">例句</p><h2>在句子里确认用法</h2>${examplesHtml(item.examples)}</section>` : ""}
${item.usage || item.patterns.length ? `<section class="panel"><p class="step">使用要点</p><h2>使用时要注意</h2>${item.usage ? `<p class="zh">${esc(item.usage)}</p>` : ""}${item.patterns.map((pattern) => `<div class="pattern"><b lang="ja">${pattern.html}</b>${pattern.zh ? `<span class="zh">${esc(pattern.zh)}</span>` : ""}</div>`).join("")}</section>` : ""}
${item.summaryHtml ? `<section class="panel"><p class="step">日语要点</p><h2>再用日语确认一次</h2><div class="summary-jp" lang="ja">${item.summaryHtml}</div></section>` : ""}
${item.kanjiGloss ? `<section class="panel"><p class="step">汉字</p><h2>从汉字扩展词语</h2><p class="zh">${esc(item.kanjiGloss)}</p></section>` : ""}
${item.related.length ? `<section class="panel"><p class="step">相关</p><h2>一起记忆的词</h2><div class="related">${item.related.map((link) => `<a class="lv-${esc(link.level)}" href="${esc(link.href)}"><span><span class="pill">${esc(link.level.toUpperCase())}</span> <strong lang="ja">${esc(link.word)}</strong><p lang="ja">${esc(link.reading)}</p><p class="zh">${esc(link.gloss)}</p></span>${link.pitch || ""}</a>`).join("")}</div></section>` : ""}
${pager(item.prev, item.next, "上一个", "下一个")}`;
}

async function findItem(section, slug) {
  const catalog = await load(dataUrl("catalog.json"));
  const brief = catalog[section].find((item) => item.slug === slug);
  if (!brief) return null;
  const items = await load(dataUrl(`${section}-${brief.level}.json`));
  return items.find((item) => item.slug === slug) || null;
}

async function render() {
  const catalog = await load(dataUrl("catalog.json"));
  const parts = route();
  const query = pageUrl().searchParams.get("q") || "";
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === parts[0]) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const missing = () => {
    view.className = "wrap";
    view.innerHTML = `<p class="empty">没有找到这个页面。</p>`;
  };
  try {
    if (!parts.length) renderHome(catalog);
    else if (parts[0] === "grammar" && parts.length === 1) renderGrammarList(catalog, "", query);
    else if (parts[0] === "grammar" && levels.includes(parts[1]) && parts.length === 2) renderGrammarList(catalog, parts[1], query);
    else if (parts[0] === "grammar" && parts[1]) {
      const item = await findItem("grammar", parts[1]);
      if (!item) missing();
      else renderGrammar(item);
    } else if (parts[0] === "reading" && parts.length === 1) renderReadingList(catalog, "", query);
    else if (parts[0] === "reading" && levels.includes(parts[1]) && parts.length === 2) renderReadingList(catalog, parts[1], query);
    else if (parts[0] === "reading" && parts[1]) {
      const item = await findItem("reading", parts[1]);
      if (!item) missing();
      else renderReading(item);
    } else if (parts[0] === "vocabulary" && parts.length === 1) renderVocabularyList(catalog, "", query);
    else if (parts[0] === "vocabulary" && parts[1] === "jlpt" && levels.includes(parts[2])) renderVocabularyList(catalog, parts[2], query);
    else if (parts[0] === "vocabulary" && parts[1]) {
      const item = await findItem("vocabulary", parts[1]);
      if (!item) missing();
      else renderVocabulary(item);
    } else missing();
  } catch (error) {
    view.className = "wrap";
    view.innerHTML = `<p class="empty">内容没有加载出来。请确认 KotobaLabData 里有数据${window.KOTOBALAB_HOST === "vscode" ? "。" : "，并在 KotobaLabWeb 目录运行 npm run preview。"}</p>`;
  }
  if (preserveSearch) {
    preserveSearch = false;
    const input = document.querySelector("[data-search]");
    if (input) {
      input.focus();
      const end = input.value.length;
      input.setSelectionRange(end, end);
    }
  } else {
    window.scrollTo(0, 0);
  }
}

document.addEventListener("click", (event) => {
  const choice = event.target.closest(".choice");
  if (choice) {
    const field = choice.closest(".question");
    const correct = Number(choice.dataset.correct) === Number(choice.dataset.index);
    field.querySelectorAll(".choice").forEach((button) => button.classList.remove("correct", "wrong"));
    choice.classList.add(correct ? "correct" : "wrong");
    const feedback = field.querySelector(".feedback");
    feedback.hidden = false;
    feedback.textContent = correct ? "答对了" : "不对，再试一次。";
    return;
  }
  const link = event.target.closest("a");
  const href = link?.getAttribute("href") || "";
  if (!link || link.target || !href.startsWith("/")) return;
  event.preventDefault();
  go(href);
});
document.addEventListener("input", (event) => {
  if (!event.target.matches("[data-search]")) return;
  const url = pageUrl();
  const value = event.target.value.trim();
  if (value) url.searchParams.set("q", value);
  else url.searchParams.delete("q");
  preserveSearch = true;
  if (window.KOTOBALAB_HOST === "vscode") memoryUrl = `${url.pathname}${url.search}`;
  else history.replaceState({}, "", url);
  render();
});
document.addEventListener("click", (event) => {
  const theme = event.target.closest("[data-theme-toggle]");
  if (theme) {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("jnihongo:theme", next);
    return;
  }
  const pref = event.target.closest("[data-display-preference]");
  if (!pref) return;
  const key = pref.dataset.displayPreference === "furigana" ? "jnihongo:display:furigana" : "jnihongo:display:translations";
  const hideClass = pref.dataset.displayPreference === "furigana" ? "hide-furigana" : "hide-translations";
  const hidden = document.documentElement.classList.toggle(hideClass);
  localStorage.setItem(key, hidden ? "off" : "on");
  pref.setAttribute("aria-pressed", String(!hidden));
});
window.addEventListener("popstate", () => {
  if (window.KOTOBALAB_HOST !== "vscode") render();
});
window.addEventListener("message", (event) => {
  if (event.data?.type !== "setHidden") return;
  document.querySelector("#lab-overlay")?.classList.toggle("visible", Boolean(event.data.hidden));
});
document.addEventListener("keydown", (event) => {
  if (!vscodeApi || event.key.toLowerCase() !== "q") return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  event.preventDefault();
  vscodeApi.postMessage({ type: "toggleHidden" });
});

function syncButtons() {
  document.querySelectorAll("[data-display-preference]").forEach((button) => {
    const hideClass = button.dataset.displayPreference === "furigana" ? "hide-furigana" : "hide-translations";
    button.setAttribute("aria-pressed", String(!document.documentElement.classList.contains(hideClass)));
  });
}
syncButtons();
render();
if (vscodeApi) vscodeApi.postMessage({ type: "ready" });
