const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const discord = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, "../res/discord.js"), "utf8") + "\nDiscordEmbed;",
  { URL, TextEncoder },
);
const shared = { title: "Title", description: "Description", url: "https://example.com/page", image: "https://example.com/image.webp" };
const build = (values, standard = {}, page = {}) => discord.build(values, standard, shared, page, {});
const text = (content) => ({ type: 10, content });
const container = (components) => ({ component: { type: 17, components } });

test("standard mode adds nothing until extra Discord metadata is entered", () => {
  assert.equal(build({}).tags.length, 0);
  const result = build({}, { "og:pubdate": "2026-12-28T12:00:00Z", oembed: "https://example.com/oembed?a=1&b=2" });
  assert.equal(result.errors.length, 0);
  assert.equal(result.tags.length, 2);
  assert.match(result.tags[1], /a=1&amp;b=2/);
  assert.equal(build({}, { "og:pubdate": "2026-12-28" }).tags.length, 0);
});

test("generated component embeds inherit shared content and decimal accent colors", () => {
  const result = build({ mode: "inline", button: "Read more" }, {}, { "theme-color": "#d8bfd8" });
  assert.equal(result.errors.length, 0);
  assert.equal(result.payload.component.accent_color, 0xd8bfd8);
  assert.equal(result.payload.component.components[0].content, "# Title\nDescription");
  assert.equal(result.payload.component.components[1].items[0].media.url, shared.image);
  assert.equal(result.payload.component.components[2].components[0].url, shared.url);
  assert.ok(result.tags[0].startsWith('<script id="discord:component-embed" type="application/json">'));
});

test("escapes raw HTML safely and measures the exact emitted UTF-8 payload", () => {
  const payload = container([text("</script><script>alert(1)</script>😀")]);
  const result = build({ mode: "inline", source: "json", payload: JSON.stringify(payload) });
  assert.equal(result.errors.length, 0);
  assert.doesNotMatch(result.json, /</);
  assert.equal(JSON.parse(result.json).component.components[0].content, payload.component.components[0].content);
  assert.equal(result.size, Buffer.byteLength(result.json));
  const oversized = build({ mode: "inline", source: "json", payload: JSON.stringify(container([text("😀".repeat(900))])) });
  assert.ok(oversized.errors.some(message => message.includes("3000")));
  assert.equal(oversized.tags.length, 0);
});

test("linked payloads enforce host relationships without fetching external JSON", () => {
  for (const host of ["example.com", "cdn.example.com"]) {
    const result = build({ mode: "linked", href: "https://" + host + "/embed.json" });
    assert.equal(result.errors.length, 0);
    assert.match(result.tags[0], /rel="discord:component-embed"/);
  }
  for (const host of ["other.com", "example.com.evil.test"]) {
    assert.ok(build({ mode: "linked", href: "https://" + host + "/embed.json" }).errors.length);
  }
});

test("rejects nested containers, interactive buttons, unsafe media, and oversized counts", () => {
  const invalid = [
    null,
    { embeds: [] },
    container([{ type: 17, components: [text("Nested")] }]),
    container([{ type: 1, components: [{ type: 2, style: 1, custom_id: "run", label: "Run" }] }]),
    container([{ type: 12, items: [{ media: { url: "javascript:alert(1)" } }] }]),
    container([{ type: 12, items: Array.from({ length: 11 }, () => ({ media: { url: shared.image } })) }]),
    container(Array.from({ length: 40 }, () => text("Text"))),
  ];
  for (const payload of invalid) {
    const result = build({ mode: "inline", source: "json", payload: JSON.stringify(payload) });
    assert.ok(result.errors.length, JSON.stringify(payload));
    assert.equal(result.tags.length, 0);
  }
});

test("supports sections, thumbnails, separators, collapsibles, and overflow link menus", () => {
  const payload = container([
    { type: 9, components: [text("Section")], accessory: { type: 11, media: { url: shared.image } } },
    { type: 14, spacing: 1 },
    { type: 24, items: [{ label: "More", components: [text("Details")] }] },
    { type: 1, components: [{ type: 25, groups: [{ components: [{ type: 26, style: 3, label: "Visit", url: shared.url }] }] }] },
  ]);
  assert.equal(discord.validate(payload).length, 0);
  const result = build({ mode: "inline", source: "json", payload: JSON.stringify(payload) });
  assert.equal(result.errors.length, 0);
  assert.equal(result.tags.length, 1);
});

test("emits a safely escaped top-level VideoObject", () => {
  const video = { "@context": "https://schema.org", "@type": "VideoObject", name: "</script>", embedUrl: shared.url };
  const result = build({}, { "video-json": JSON.stringify(video) });
  assert.equal(result.errors.length, 0);
  assert.match(result.tags[0], /type="application\/ld\+json"/);
  assert.doesNotMatch(result.tags[0], /name":"<\/script/);
});

test("accepts exactly 3000 emitted bytes and rejects 3001", () => {
  const overhead = Buffer.byteLength(discord.serialize(container([text("")])));
  const payload = container([text("a".repeat(3000 - overhead))]);
  const exact = build({ mode: "inline", source: "json", payload: JSON.stringify(payload) });
  assert.equal(exact.errors.length, 0);
  const body = exact.tags[0].match(/<script[^>]*>([\s\S]*)<\/script>/)[1];
  assert.equal(Buffer.byteLength(body), 3000);
  payload.component.components[0].content += "a";
  const over = build({ mode: "inline", source: "json", payload: JSON.stringify(payload) });
  assert.equal(over.size, 3001);
  assert.equal(over.tags.length, 0);
});

test("rejects pasted custom emoji markup and accepts separated names and IDs", () => {
  for (const emoji of [
    { name: "<:bwaa:1235891306031747084>", id: "<:bwaa:1235891306031747084>" },
    { name: "bwaa", id: 1235891306031747084 },
    { animated: true },
  ]) {
    const payload = container([{ type: 1, components: [{ type: 2, style: 5, label: "Home", url: shared.url, emoji }] }]);
    assert.ok(discord.validate(payload).some(error => error.includes("Emoji")));
  }
  const payload = container([{ type: 1, components: [{
    type: 2, style: 5, label: "Home", url: shared.url,
    emoji: { name: "bwaa", id: "1235891306031747084" },
  }] }]);
  assert.equal(discord.validate(payload).length, 0);
});
