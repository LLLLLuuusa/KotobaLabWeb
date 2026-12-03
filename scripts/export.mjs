import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "node-html-parser";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const project = path.resolve(root, "..");
const dataDir = path.join(project, "KotobaLabData");
const grammarZhPath = path.join(project, "grammar-static", "src", "zh.json");
if (!fs.existsSync(grammarZhPath)) {
  console.error("旧的静态工程已移除。网页和插件都读取 KotobaLabData，不需要重新导出。");
  process.exit(1);
}
const grammarZh = JSON.parse(fs.readFileSync(grammarZhPath, "utf8"));
const glossZh = JSON.parse(fs.readFileSync(path.join(project, "reading-static", "src", "gloss-zh.json"), "utf8"));

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}
function zh(english) {
  const key = clean(english);
  return key ? grammarZh[key] || key : "";
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const grammarSource = readJson(path.join(project, "grammar-static", "dist", "data", "grammar.json"));
const readingSource = readJson(path.join(project, "reading-static", "dist", "data", "readings.json"));
const grammarSlugs = new Set(grammarSource.points.map((item) => item.slug));
const readingSlugs = new Set(readingSource.articles.map((item) => item.slug));

function rewritePath(href) {
  if (!href || /^https?:/i.test(href) || href.startsWith("#") || href.startsWith("mailto:")) return "";
  const pathname = href.split(/[?#]/)[0];
  if (pathname.startsWith("/vocabulary/")) {
    const slug = pathname.replace(/^\/vocabulary\//, "").replace(/\/$/, "");
    return slug ? `/vocabulary/${slug}/` : "";
  }
  if (pathname.startsWith("/reading/")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts.length === 1) return "/reading/";
    if (parts.length === 2 && ["n5", "n4", "n3", "n2", "n1"].includes(parts[1])) return `/reading/${parts[1]}/`;
    const slug = parts.at(-1);
    return readingSlugs.has(slug) ? `/reading/${slug}/` : "";
  }
  if (pathname.startsWith("/grammar/")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts.length === 1) return "/grammar/";
    if (parts.length === 2 && ["n5", "n4", "n3", "n2", "n1"].includes(parts[1])) return `/grammar/${parts[1]}/`;
    const slug = parts.at(-1);
    return grammarSlugs.has(slug) ? `/grammar/${slug}/` : "";
  }
  if (pathname.startsWith("/kanji/")) return "";
  const slug = pathname.replace(/^\/|\/$/g, "");
  if (!slug || slug.includes("/")) return "";
  if (grammarSlugs.has(slug)) return `/grammar/${slug}/`;
  if (readingSlugs.has(slug)) return `/reading/${slug}/`;
  return "";
}

function cleanHtml(html) {
  if (!html) return "";
  const rootNode = parse(`<div id="export-root">${html}</div>`);
  const box = rootNode.querySelector("#export-root");
  box.querySelectorAll("button, audio, source, img, link, script").forEach((node) => node.remove());
  box.querySelectorAll("a").forEach((anchor) => {
    const href = rewritePath(anchor.getAttribute("href"));
    if (!href) {
      anchor.replaceWith(anchor.innerHTML);
    } else {
      anchor.setAttribute("href", href);
    }
  });
  return box.innerHTML
    .replace(/\sdata-astro-[a-z0-9-]+(?:=(?:"[^"]*"|'[^']*'))?/g, "")
    .replace(/\sdata-ruby-[a-z0-9-]+(?:=(?:"[^"]*"|'[^']*'))?/g, "")
    .replace(/\sdata-learning-furigana="[^"]*"/g, "")
    .replace(/\sdata-source-text="[^"]*"/g, "")
    .trim();
}

function linkCard(link) {
  return {
    href: rewritePath(link.href),
    level: clean(link.level).replace(/^JLPT\s*/i, "").toLowerCase(),
    title: clean(link.title),
    text: clean(link.text || link.excerpt),
  };
}

const grammar = grammarSource.points.map((item) => ({
  level: item.level,
  slug: item.slug,
  number: item.number,
  title: item.title,
  summaryJa: item.summaryJa,
  summaryZh: zh(item.summaryEn),
  examples: item.examples.map((example) => ({ html: cleanHtml(example.html), zh: zh(example.english) })),
  usages: (item.usages || []).map((usage) => ({
    title: usage.title,
    text: usage.text,
    examples: usage.examples.map((example) => ({ html: cleanHtml(example.html), zh: zh(example.english) })),
  })),
  formation: item.formation.map((row) => row.map((cell) => cleanHtml(cell))),
  notes: item.notes.map((note) => cleanHtml(note)),
  similar: item.similar.map(linkCard).filter((link) => link.href),
  readings: item.readings.map(linkCard).filter((link) => link.href),
  prev: item.prev ? { href: rewritePath(item.prev.href), title: item.prev.title } : null,
  next: item.next ? { href: rewritePath(item.next.href), title: item.next.title } : null,
}));

const reading = readingSource.articles.map((item) => ({
  level: item.level,
  slug: item.slug,
  title: item.title,
  formatLabel: item.formatLabel,
  time: item.time,
  lengthLabel: item.lengthLabel,
  excerpt: item.excerpt,
  passageHtml: cleanHtml(item.passageHtml),
  questions: item.questions.map((question) => ({
    number: question.number,
    promptHtml: cleanHtml(question.promptHtml),
    correctIndex: question.correctIndex,
    choices: question.choices.map((choice) => cleanHtml(choice.html)),
  })),
  grammar: item.grammar.map((link) => ({
    href: rewritePath(link.href),
    level: clean(link.level).replace(/^JLPT\s*/i, "").toLowerCase(),
    title: link.title,
  })).filter((link) => link.href),
  kanji: item.kanji.map((link) => ({
    char: link.char,
    on: link.on,
    kun: link.kun,
    meaning: glossZh[link.meaning] || link.meaning,
  })),
  prev: item.prev ? { href: rewritePath(item.prev.href), title: item.prev.title } : null,
  next: item.next ? { href: rewritePath(item.next.href), title: item.next.title } : null,
}));

function textOf(node) {
  if (!node) return "";
  const copy = parse(`<div>${node.innerHTML}</div>`);
  copy.querySelectorAll("rt, rp").forEach((item) => item.remove());
  return clean(copy.textContent);
}

const vocabularyDir = path.join(project, "vocabulary-static", "dist", "vocabulary");
const vocabulary = fs.readdirSync(vocabularyDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "jlpt")
  .map((entry) => {
    const html = fs.readFileSync(path.join(vocabularyDir, entry.name, "index.html"), "utf8");
    const page = parse(html);
    const main = page.querySelector("main");
    const hero = main.querySelector(".article-hero");
    const meanings = [...hero.querySelectorAll(":scope > p.zh")].map((node) => textOf(node));
    const pager = [...main.querySelectorAll(".pager a")].map((link) => ({
      href: rewritePath(link.getAttribute("href")),
      title: textOf(link.querySelector("strong")),
      label: textOf(link.querySelector("small")),
    }));
    const section = (id) => main.querySelector(`#${id}`);
    const senses = [...(section("word-senses")?.querySelectorAll(".sense") || [])].map((sense) => ({
      titleHtml: cleanHtml(sense.querySelector("h3")?.innerHTML || ""),
      texts: [...sense.querySelectorAll("p.zh")].map((node) => textOf(node)),
    }));
    const examples = [...(section("word-examples")?.querySelectorAll(".example") || [])].map((example) => ({
      html: cleanHtml(example.querySelector("p[lang=ja]")?.innerHTML || ""),
      zh: textOf(example.querySelector("p.zh")),
    }));
    const usage = section("word-usage");
    const patterns = [...(usage?.querySelectorAll(".pattern") || [])].map((pattern) => ({
      html: cleanHtml(pattern.querySelector("b")?.innerHTML || ""),
      zh: textOf(pattern.querySelector(".zh")),
    }));
    const related = [...main.querySelectorAll("section.panel")].flatMap((panel) => {
      if (!textOf(panel.querySelector("h2")).includes("一起记忆")) return [];
      return [...panel.querySelectorAll(".kanji-link")].map((card) => ({
        href: rewritePath(card.querySelector("a")?.getAttribute("href")),
        level: textOf(card.querySelector(".pill")).toLowerCase(),
        word: textOf(card.querySelector("strong")),
        reading: textOf(card.querySelector("p[lang=ja]")),
        gloss: textOf(card.querySelector("p.zh")),
        pitch: cleanHtml(card.querySelector(".vocabulary-pitch-contours")?.outerHTML || ""),
      })).filter((item) => item.href);
    });
    return {
      level: (page.querySelector("body")?.getAttribute("class") || "").match(/lv-(n\d)/)?.[1] || "",
      slug: entry.name,
      word: textOf(hero.querySelector("h1")),
      reading: textOf(hero.querySelector(".reading")),
      pos: [...hero.querySelectorAll(".meta span")].map(textOf).find((item) => !/^N\d$/.test(item)) || "",
      headwordHtml: cleanHtml(hero.querySelector("h1")?.innerHTML || ""),
      gloss: meanings[0] || "",
      detail: meanings[1] || "",
      pitch: cleanHtml(hero.querySelector(".vocabulary-pitch-contours")?.outerHTML || ""),
      senses,
      examples,
      usage: textOf(usage?.querySelector(":scope > p.zh")),
      patterns,
      summaryHtml: cleanHtml(section("word-japanese")?.querySelector(".summary-jp")?.innerHTML || ""),
      kanjiGloss: textOf(section("word-kanji")?.querySelector("p.zh")),
      related,
      prev: pager.find((link) => link.label === "上一个") || null,
      next: pager.find((link) => link.label === "下一个") || null,
    };
  });

const levels = ["n5", "n4", "n3", "n2", "n1"];
fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });

function writeLevel(name, items, pickList) {
  const catalog = [];
  for (const level of levels) {
    const group = items.filter((item) => item.level === level);
    fs.writeFileSync(path.join(dataDir, `${name}-${level}.json`), JSON.stringify(group));
    catalog.push(...group.map(pickList));
  }
  return catalog;
}

const catalog = {
  grammar: writeLevel("grammar", grammar, (item) => ({
    level: item.level, slug: item.slug, number: item.number, title: item.title, summary: item.summaryZh || item.summaryJa,
  })),
  reading: writeLevel("reading", reading, (item) => ({
    level: item.level, slug: item.slug, title: item.title, formatLabel: item.formatLabel, time: item.time, excerpt: item.excerpt,
  })),
  vocabulary: writeLevel("vocabulary", vocabulary, (item) => ({
    level: item.level, slug: item.slug, word: item.word, reading: item.reading, pos: item.pos, gloss: item.gloss,
  })),
};
fs.writeFileSync(path.join(dataDir, "catalog.json"), JSON.stringify(catalog));

const files = fs.readdirSync(dataDir);
let bytes = 0;
for (const file of files) bytes += fs.statSync(path.join(dataDir, file)).size;
console.log(`grammar ${grammar.length}, reading ${reading.length}, vocabulary ${vocabulary.length}`);
console.log(`data ${files.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
const remote = JSON.stringify(catalog).includes("http") || grammar.some((item) => JSON.stringify(item).includes("http")) || vocabulary.some((item) => JSON.stringify(item).includes("http"));
console.log(`remote urls ${remote}`);
