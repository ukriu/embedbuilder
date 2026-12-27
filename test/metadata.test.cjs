const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../res/metadata.js"), "utf8");
const { build } = vm.runInNewContext(source + "\nMetadata;");

function generate(values) {
  return build({
    page: {}, pageGroups: {}, graph: {}, graphGroups: {}, usePage: true,
    cards: {}, cardGroups: {}, moreGroups: {}, custom: [], ...values,
  });
}

test("uses the canonical URL for og:url and escapes markup in text and attributes", () => {
  const { output, graphPreview, count } = generate({
    page: {
      title: 'A & B </title>',
      description: 'A "quote"\nand <angle brackets>',
      canonical: "https://example.test/page?a=1&b=2",
      image: "https://example.test/share.png",
      "image-alt": "Two people",
    },
  });
  assert.match(output, /<title>A &amp; B &lt;\/title&gt;<\/title>/);
  assert.match(output, /name="description" content="A &quot;quote&quot;&#10;and &lt;angle brackets&gt;"/);
  assert.match(output, /property="og:url" content="https:\/\/example\.test\/page\?a=1&amp;b=2"/);
  assert.match(output, /property="og:image" content="https:\/\/example\.test\/share\.png"/);
  assert.match(output, /property="og:image:alt" content="Two people"/);
  assert.equal(graphPreview.title, 'A & B </title>');
  assert.equal(count, 9);
});

test("keeps structured media together and skips properties without a root", () => {
  const { output, graphPreview } = generate({
    page: { image: "https://example.test/fallback.png" },
    graphGroups: {
      image: [
        { "og:image": "https://example.test/first.png", "og:image:width": "1200" },
        { "og:image:url": "https://example.test/second.png", "og:image:alt": "Second image" },
        { "og:image:height": "630" },
      ],
      video: [{ "og:video": "https://example.test/movie.mp4", "og:video:type": "video/mp4" }],
      audio: [{ "og:audio": "https://example.test/audio.mp3", "og:audio:type": "audio/mpeg" }],
    },
  });
  assert.match(output, /first\.png">\n<meta property="og:image:width" content="1200"/);
  assert.match(output, /second\.png">\n<meta property="og:image:alt" content="Second image"/);
  assert.match(output, /movie\.mp4">\n<meta property="og:video:type" content="video\/mp4"/);
  assert.match(output, /audio\.mp3">\n<meta property="og:audio:type" content="audio\/mpeg"/);
  assert.doesNotMatch(output, /og:image:height|fallback.png/);
  assert.equal(graphPreview.image, "https://example.test/first.png");
});

test("allows per-field overrides and disabling Open Graph inheritance", () => {
  const page = { title: "Page title", image: "https://example.test/share.png", "image-alt": "Page alt" };
  const graph = { "og:title": "Social title" };
  const graphGroups = { image: [{ "og:image:alt": "Social alt" }] };
  assert.equal(generate({ page, graph, graphGroups }).graphPreview.alt, "Social alt");
  const { output, graphPreview } = generate({ page, graph, graphGroups, usePage: false });
  assert.match(output, /property="og:title" content="Social title"/);
  assert.doesNotMatch(output, /og:image/);
  assert.equal(graphPreview.image, undefined);
});

test("emits only the active Open Graph type and X Card details", () => {
  const graphGroups = {
    article: [{ "article:tag": "First\n\nSecond" }],
    actors: [{ "video:actor": "https://example.test/actor", "video:actor:role": "Lead" }],
  };
  const cardGroups = {
    player: [{ "twitter:player": "https://example.test/player" }],
    iphone: [{ "twitter:app:id:iphone": "12345" }],
  };
  const { output, cardPreview } = generate({
    graph: { "og:type": "article", "og:description": "Open Graph description" }, graphGroups,
    cards: { "twitter:card": "player", "twitter:title": "X override" }, cardGroups,
  });
  assert.match(output, /article:tag" content="First">\n<meta property="article:tag" content="Second"/);
  assert.match(output, /<meta name="twitter:player" content="https:\/\/example.test\/player"/);
  assert.doesNotMatch(output, /video:actor|twitter:app:id/);
  assert.equal(cardPreview.title, "X override");
  assert.equal(cardPreview.description, "Open Graph description");

  const switched = generate({
    graph: { "og:type": "video.movie" }, graphGroups,
    cards: { "twitter:card": "app" }, cardGroups,
  }).output;
  assert.match(switched, /video:actor" content="[^"]+">\n<meta property="video:actor:role" content="Lead"/);
  assert.match(switched, /<meta name="twitter:app:id:iphone" content="12345"/);
  assert.doesNotMatch(switched, /article:tag|twitter:player/);
});

test("writes conditional theme colors ahead of the default and preserves custom attributes", () => {
  const { output, errors } = generate({
    page: { "theme-color": "white" },
    pageGroups: { theme: [{ "theme-color": "black", media: "(prefers-color-scheme: dark)" }] },
    custom: [
      'itemprop=identifier\ncontent=a=b<c\nlang=en',
      'property=example:empty\ncontent=',
      'name=missing-content',
      'name=duplicate\nNAME=other\ncontent=example',
    ],
  });
  assert.match(output, /content="black" media="\(prefers-color-scheme: dark\)">\n<meta name="theme-color" content="white">/);
  assert.match(output, /itemprop="identifier" content="a=b&lt;c" lang="en"/);
  assert.match(output, /property="example:empty" content=""/);
  assert.doesNotMatch(output, /missing-content|duplicate/);
  assert.match(errors[2], /content=/);
  assert.match(errors[3], /once/);
});

test("normalizes encoding placement and rejects duplicate declarations", () => {
  const custom = ["charset=UTF-8", "http-equiv=Content-Type\ncontent=text/html; charset=utf-8"];
  const { output, errors } = generate({ page: { title: "Example" }, custom });
  assert.ok(output.startsWith('<meta charset="UTF-8">'));
  assert.equal(output.match(/charset/gi).length, 1);
  assert.match(errors[1], /one encoding declaration/);
  const builtin = generate({ pageGroups: { browser: [{ encoding: "legacy" }] }, custom });
  assert.ok(builtin.output.startsWith('<meta http-equiv="Content-Type" content="text/html; charset=utf-8">'));
  assert.match(builtin.errors[0], /one encoding declaration/);
});
