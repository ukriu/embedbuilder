"use strict";

const Metadata = (() => {
  const viewportDefault = "width=device-width, initial-scale=1";
  const imageExample = "https://example.com/share.png";
  const field = (key, label, options = {}) => ({ key, label, ...options });
  const url = (key, label, placeholder = "https://example.com/") => field(key, label, { type: "url", placeholder });
  const lines = (key, label) => field(key, label, { lines: true, hint: "One value per line." });
  const group = (id, label, fields, options = {}) => ({ id, label, fields, ...options });
  const directive = (key, label, options) => field(key, label, { ...options, attribute: "http-equiv" });

  const pageFields = [
    field("title", "Page title", { element: "title", wide: true, placeholder: "Your page title" }),
    field("description", "Description", { multiline: true, wide: true, placeholder: "A short description of your page" }),
    url("canonical", "Canonical URL"),
    url("image", "Share image URL", imageExample),
    field("image-alt", "Share image alt text", { wide: true, placeholder: "Describe the image" }),
    field("theme-color", "Theme color", { type: "color", placeholder: "#d8bfd8" }),
    field("robots", "Robots directives", {
      placeholder: "index, follow",
      suggestions: ["index, follow", "noindex, follow", "index, nofollow", "noindex, nofollow", "max-image-preview:large"],
    }),
  ];

  const pageOptions = [
    group("browser", "Browser settings", [
      field("encoding", "Character encoding", {
        value: "utf-8",
        options: [["", "Omit"], ["utf-8", "UTF-8"], ["legacy", "UTF-8, via Content-Type"]],
      }),
      field("viewport", "Viewport", {
        value: viewportDefault,
        suggestions: [viewportDefault, viewportDefault + ", viewport-fit=cover"],
      }),
      field("color-scheme", "Color scheme", { suggestions: ["normal", "light", "dark", "light dark", "dark light", "only light"] }),
      field("referrer", "Referrer policy", {
        suggestions: ["no-referrer", "no-referrer-when-downgrade", "origin", "origin-when-cross-origin",
          "same-origin", "strict-origin", "strict-origin-when-cross-origin", "unsafe-url"],
      }),
      directive("Content-Security-Policy", "Content Security Policy", { multiline: true, wide: true }),
      directive("refresh", "Refresh or redirect", { placeholder: "10; url=https://example.com/" }),
      directive("default-style", "Preferred stylesheet title"),
      directive("content-language", "Content language (legacy)", { placeholder: "en" }),
      directive("X-UA-Compatible", "X-UA-Compatible (legacy)", { suggestions: ["IE=edge", "chrome=1"] }),
      field("origin-trial", "Origin trial token"),
      field("text-scale", "Text scale", { suggestions: ["scale"] }),
      field("responsive-embedded-sizing", "Responsive embedded sizing", {
        options: [["", "Omit"], ["enabled", "Enabled"]],
        presenceOnly: true,
      }),
    ]),
    group("indexing", "Search and verification", [
      field("title", "Legacy meta title"),
      field("author", "Author"),
      lines("creator", "Creators"),
      field("publisher", "Publisher"),
      field("keywords", "Keywords", { placeholder: "design, portfolio" }),
      field("generator", "Generator"),
      field("googlebot", "Googlebot directives"),
      field("googlebot-news", "Googlebot News directives"),
      field("bingbot", "Bingbot directives"),
      field("rating", "Content rating", { suggestions: ["adult", "RTA-5042-1996-1400-1577-RTA"] }),
      field("google", "Google directives", { suggestions: ["notranslate", "nopagereadaloud"] }),
      field("google-site-verification", "Google verification"),
      field("msvalidate.01", "Bing verification"),
      field("yandex-verification", "Yandex verification"),
      field("p:domain_verify", "Pinterest verification"),
    ]),
    group("theme", "Theme colors by media query", [
      field("theme-color", "Theme color", { type: "color" }),
      field("media", "Media query", { placeholder: "(prefers-color-scheme: dark)" }),
    ], { repeat: "theme color", root: "theme-color" }),
    group("webapp", "Mobile apps and browser tiles", [
      field("application-name", "Application name"),
      field("mobile-web-app-capable", "Mobile web app capable", { suggestions: ["yes", "no"] }),
      field("apple-mobile-web-app-capable", "Apple web app capable", { suggestions: ["yes", "no"] }),
      field("apple-mobile-web-app-title", "Apple web app title"),
      field("apple-mobile-web-app-status-bar-style", "Apple status bar", { suggestions: ["default", "black", "black-translucent"] }),
      field("apple-itunes-app", "Apple Smart App Banner", { placeholder: "app-id=123456789, app-argument=myapp://home" }),
      field("format-detection", "Format detection", { suggestions: ["telephone=no", "telephone=no, email=no, address=no"] }),
      field("msapplication-TileColor", "Windows tile color", { type: "color" }),
      url("msapplication-TileImage", "Windows tile image"),
      url("msapplication-config", "Windows browser config"),
    ]),
  ];

  const graphTypes = [
    "website", "article", "book", "profile", "rich", "video", "instapp:photo", "music.song", "music.album", "music.playlist", "music.radio_station",
    "video.movie", "video.episode", "video.tv_show", "video.other", "payment.link",
  ];
  const graphFields = [
    field("og:type", "Object type", { suggestions: graphTypes, placeholder: "website" }),
    field("og:site_name", "Site name"),
    url("og:url", "Open Graph URL"),
    field("og:title", "Open Graph title"),
    field("og:description", "Open Graph description", { multiline: true, wide: true }),
    field("og:locale", "Locale", { placeholder: "en_US" }),
    field("og:determiner", "Determiner", {
      options: ["", ["empty", "Empty determiner"], "a", "an", "the", "auto"],
      emptyValue: "empty",
    }),
    lines("og:locale:alternate", "Alternate locales"),
  ];

  function graphMedia(type) {
    const root = "og:" + type;
    const fields = [
      url(root, "URL", type === "image" ? imageExample : "https://example.com/"),
      { ...url(root + ":url", "URL alias"), hint: "Used when URL is blank." },
      url(root + ":secure_url", "HTTPS URL"),
      field(root + ":type", "MIME type", { placeholder: { image: "image/png", video: "video/mp4", audio: "audio/mpeg" }[type] }),
    ];
    if (type !== "audio") {
      fields.push(
        field(root + ":width", "Width in pixels", { numeric: true }),
        field(root + ":height", "Height in pixels", { numeric: true }),
        field(root + ":alt", "Alt text", { wide: true }),
      );
    }
    const label = type[0].toUpperCase() + type.slice(1);
    return group(type, label, fields, { repeat: type, root, alias: root + ":url", initial: true });
  }

  function musicTracks(key, types) {
    const root = "music:" + key;
    return group(key, key === "album" ? "Albums" : "Songs", [
      url(root, key === "album" ? "Album URL" : "Song URL"),
      field(root + ":disc", "Disc number", { numeric: true }),
      field(root + ":track", "Track number", { numeric: true }),
    ], { types, repeat: key, root, initial: true });
  }

  const videoTypes = ["video.movie", "video.episode", "video.tv_show", "video.other"];
  const graphOptions = [
    graphMedia("image"),
    graphMedia("video"),
    graphMedia("audio"),
    group("article", "Article details", [
      field("article:published_time", "Published time", { placeholder: "2026-01-01T12:00:00Z" }),
      field("article:modified_time", "Modified time"),
      field("article:expiration_time", "Expiration time"),
      field("article:section", "Section"),
      lines("article:author", "Author profile URLs"),
      lines("article:tag", "Article tags"),
    ], { types: ["article"] }),
    group("book", "Book details", [
      field("book:isbn", "ISBN"),
      field("book:release_date", "Release date", { placeholder: "2026-01-01" }),
      lines("book:author", "Author profile URLs"),
      lines("book:tag", "Book tags"),
    ], { types: ["book"] }),
    group("profile", "Profile details", [
      field("profile:first_name", "First name"),
      field("profile:last_name", "Last name"),
      field("profile:username", "Username"),
      field("profile:gender", "Gender", { options: ["", "male", "female"] }),
    ], { types: ["profile"] }),
    group("music", "Music details", [
      field("music:duration", "Duration in seconds", { types: ["music.song"], numeric: true }),
      lines("music:musician", "Musician profile URLs"),
      field("music:release_date", "Release date", { types: ["music.album"], placeholder: "2026-01-01" }),
    ], { types: ["music.song", "music.album"] }),
    group("radio", "Playlist or station details", [
      url("music:creator", "Creator profile URL"),
    ], { types: ["music.playlist", "music.radio_station"] }),
    musicTracks("album", ["music.song"]),
    musicTracks("song", ["music.album", "music.playlist"]),
    group("video-details", "Video details", [
      field("video:duration", "Duration in seconds", { numeric: true }),
      field("video:release_date", "Release date", { placeholder: "2026-01-01" }),
      { ...url("video:series", "Series URL"), types: ["video.episode"] },
      lines("video:director", "Director profile URLs"),
      lines("video:writer", "Writer profile URLs"),
      lines("video:tag", "Video tags"),
    ], { types: videoTypes }),
    group("actors", "Video actors", [
      url("video:actor", "Actor profile URL"),
      field("video:actor:role", "Role"),
    ], { types: videoTypes, repeat: "actor", root: "video:actor", initial: true }),
    group("payment", "Payment link details (beta)", [
      field("payment:description", "Payment description"),
      field("payment:currency", "Currency code", { placeholder: "USD" }),
      field("payment:amount", "Amount", { placeholder: "12.50" }),
      field("payment:expires_at", "Expiration time", { placeholder: "2026-12-31T23:59:59Z" }),
      field("payment:status", "Status", { options: ["", "PENDING", "PAID", "FAILED", "EXPIRED"] }),
      field("payment:id", "Payment ID"),
      url("payment:success_url", "Success URL"),
    ], { types: ["payment.link"] }),
  ];

  const cardFields = [
    field("twitter:card", "Card type", { options: [
      ["", "Omit"], ["summary", "Summary"], ["photo", "Photo (Discord)"], ["summary_large_image", "Summary with large image"], ["player", "Player"], ["app", "App"],
    ], wide: true }),
    field("twitter:title", "X Card title", { wide: true }),
    field("twitter:description", "X Card description", { multiline: true, wide: true }),
    url("twitter:image", "X Card image URL", imageExample),
    field("twitter:image:alt", "X Card image alt text"),
    field("twitter:image:width", "Image width (Discord)", { numeric: true }),
    field("twitter:image:height", "Image height (Discord)", { numeric: true }),
  ];

  const cardOptions = [
    group("attribution", "Account attribution", [
      field("twitter:site", "Site handle", { placeholder: "@site" }),
      field("twitter:site:id", "Site account ID", { numeric: true }),
      field("twitter:creator", "Creator handle", { placeholder: "@author" }),
      field("twitter:creator:id", "Creator account ID", { numeric: true }),
    ]),
    group("player", "Player card details", [
      url("twitter:player", "HTTPS player URL"),
      field("twitter:player:width", "Player width in pixels", { numeric: true }),
      field("twitter:player:height", "Player height in pixels", { numeric: true }),
      url("twitter:player:stream", "Direct stream URL"),
      field("twitter:player:stream:content_type", "Stream MIME type"),
    ], { types: ["player"], open: true }),
    group("country", "App card country", [
      field("twitter:app:country", "App Store country", { placeholder: "US" }),
    ], { types: ["app"], open: true }),
    ...[["iphone", "iPhone"], ["ipad", "iPad"], ["googleplay", "Google Play"]].map(([key, label]) => group(key, label, [
      field("twitter:app:name:" + key, "App name"),
      field("twitter:app:id:" + key, "Store ID"),
      url("twitter:app:url:" + key, "App deep link", "myapp://home"),
    ], { types: ["app"] })),
  ];

  const moreOptions = [
    group("facebook", "Facebook and Pinterest", [
      field("fb:app_id", "Facebook app ID", { numeric: true, attribute: "property" }),
      { ...lines("fb:admins", "Facebook admin IDs"), attribute: "property" },
      field("fb:pages", "Facebook page IDs", { attribute: "property" }),
      field("pinterest-rich-pin", "Pinterest Rich Pins", { suggestions: ["true", "false"] }),
      field("pinterest", "Pinterest behavior", { suggestions: ["nopin", "nohover"] }),
    ]),
    ...[
      ["ios", "iOS", ["url", "app_store_id", "app_name"]],
      ["iphone", "iPhone", ["url", "app_store_id", "app_name"]],
      ["ipad", "iPad", ["url", "app_store_id", "app_name"]],
      ["android", "Android", ["url", "package", "class", "app_name"]],
      ["windows", "Windows", ["url", "app_id", "app_name"]],
      ["windows_phone", "Windows Phone", ["url", "app_id", "app_name"]],
      ["windows_universal", "Windows Universal", ["url", "app_id", "app_name"]],
      ["web", "Web fallback", ["url", "should_fallback"]],
    ].map(([key, label, keys]) => group("al-" + key, "App Links · " + label, keys.map((name) => ({
      ...{
        url: url(name, key === "web" ? "Fallback URL" : "App deep link", key === "web" ? undefined : "myapp://home"),
        app_store_id: field(name, "App Store ID", { numeric: true }),
        app_id: field(name, "App ID"),
        app_name: field(name, "App name"),
        package: field(name, "Package name"),
        class: field(name, "Class name"),
        should_fallback: field(name, "Allow web fallback", { options: ["", "true", "false"] }),
      }[name],
      key: "al:" + key + ":" + name,
      attribute: "property",
    })), key === "web" ? {} : { repeat: "app" })),
  ];

  const escapes = { "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;", "\n": "&#10;", "\r": "&#13;" };
  const escape = (value) => value.replace(/[&"<>\n\r]/g, (character) => escapes[character]);

  function tag(element, attributes) {
    return "<" + element + Object.entries(attributes)
      .map(([name, value]) => ` ${name}="${escape(value)}"`).join("") + ">";
  }

  function meta(attribute, key, content) {
    return tag("meta", { [attribute]: key, content });
  }

  function applies(definition, type) {
    return !definition.types || definition.types.includes(type);
  }

  function describeField(definition, value, attribute) {
    const { key, element, emptyValue, presenceOnly, lines: split } = definition;
    if (!value) return [];
    if (element === "title") return ["<title>" + escape(value) + "</title>"];
    const kind = definition.attribute || attribute;
    if (presenceOnly) return [tag("meta", { [kind]: key })];
    return (split ? value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : [value])
      .map((content) => meta(kind, key, content === emptyValue ? "" : content));
  }

  function readFields(fields, values, attribute, type) {
    return fields.filter((definition) => applies(definition, type))
      .flatMap((definition) => describeField(definition, values[definition.key], attribute));
  }

  function readGroups(groups, values, attribute, type) {
    return groups.filter((definition) => applies(definition, type)).flatMap((definition) =>
      (values[definition.id] || []).flatMap((row) => {
        const { root, alias, fields } = definition;
        if (root && !row[root] && !row[alias]) return [];
        if (definition.id === "theme") {
          return row.media ? [tag("meta", { name: root, content: row[root], media: row.media })] : [];
        }
        return readFields(fields, alias && row[root] ? { ...row, [alias]: "" } : row, attribute, type);
      }));
  }

  function parseCustom(text) {
    const attributes = Object.create(null);
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const match = /^\s*([a-zA-Z_:][a-zA-Z0-9_:.-]*)\s*=(.*)$/.exec(line);
      if (!match) return { error: "Use one attribute=value pair per line." };
      const name = match[1].toLowerCase();
      if (Object.hasOwn(attributes, name)) return { error: "Use each attribute once per tag." };
      attributes[name] = match[2].trim();
    }
    const keys = ["name", "property", "http-equiv", "itemprop", "charset"];
    const present = keys.filter((key) => Object.hasOwn(attributes, key));
    if (!Object.keys(attributes).length) return {};
    if (present.length !== 1 || !attributes[present[0]]) {
      return { error: "Enter exactly one of name, property, http-equiv, itemprop, or charset." };
    }
    const encoding = present[0] === "charset" ||
      (present[0] === "http-equiv" && attributes["http-equiv"].toLowerCase() === "content-type");
    if (present[0] !== "charset" && !Object.hasOwn(attributes, "content")) {
      return { error: "Add a content= line." };
    }
    if (present[0] === "charset" && Object.hasOwn(attributes, "content")) {
      return { error: "Remove content= from the charset tag." };
    }
    return { html: tag("meta", attributes), encoding };
  }

  function build({ page, pageGroups, graph, graphGroups, usePage, cards, cardGroups, moreGroups, custom }) {
    const graphType = graph["og:type"] || "website";
    const cardType = cards["twitter:card"];
    const graphValues = { ...graph };
    const suppliedImages = graphGroups.image || [];
    const imageRows = suppliedImages.filter((row) => row["og:image"] || row["og:image:url"]);
    if (usePage) {
      graphValues["og:title"] ||= page.title;
      graphValues["og:description"] ||= page.description;
      graphValues["og:url"] ||= page.canonical;
      if (!imageRows.length && page.image) {
        const [first = {}] = suppliedImages;
        imageRows.push({ ...first, "og:image": page.image, "og:image:alt": first["og:image:alt"] || page["image-alt"] });
      }
    }

    const graphExtra = readGroups(graphOptions, { ...graphGroups, image: imageRows }, "property", graphType);
    if (graphExtra.length || Object.values(graphValues).some(Boolean)) graphValues["og:type"] = graphType;
    const graphTags = [...readFields(graphFields, graphValues, "property"), ...graphExtra];
    const cardTags = [...readFields(cardFields, cards, "name"), ...readGroups(cardOptions, cardGroups, "name", cardType)];
    const [browser = {}] = pageGroups.browser || [];
    const customTags = custom.map(parseCustom);
    let encoding = browser.encoding === "legacy" ? meta("http-equiv", "Content-Type", "text/html; charset=utf-8") : "";
    if (browser.encoding === "utf-8") encoding = tag("meta", { charset: "utf-8" });
    for (const entry of customTags) {
      if (!entry.encoding) continue;
      if (encoding) {
        entry.error = "Use one encoding declaration. To use this tag, remove the other declaration.";
        delete entry.html;
      } else {
        encoding = entry.html;
      }
    }

    const pageTags = [
      ...readFields(pageFields.filter((item) => !["canonical", "image", "image-alt", "theme-color"].includes(item.key)), page, "name"),
      ...(page.canonical ? [tag("link", { rel: "canonical", href: page.canonical })] : []),
      ...readGroups(pageOptions, {
        ...pageGroups,
        browser: [{ ...browser, encoding: "" }],
      }, "name"),
      ...describeField(pageFields.find((item) => item.key === "theme-color"), page["theme-color"], "name"),
    ];
    const moreTags = [...readGroups(moreOptions, moreGroups, "name"),
      ...customTags.filter((entry) => entry.html && !entry.encoding).map((entry) => entry.html)];
    const sections = [
      ["Page metadata", [...(encoding ? [encoding] : []), ...pageTags]],
      ["Open Graph", graphTags],
      ["X Cards", cardTags],
      ["Additional metadata", moreTags],
    ].filter(([, tags]) => tags.length);
    const output = sections.map(([label, tags], index) => {
      if (index === 0 && encoding) return [tags[0], ...(tags.length > 1 ? ["<!-- " + label + " -->", ...tags.slice(1)] : [])].join("\n");
      return ["<!-- " + label + " -->", ...tags].join("\n");
    }).join("\n\n");
    const count = sections.reduce((total, [, tags]) => total + tags.length, 0);
    const [firstImage = {}] = imageRows;
    const graphPreview = {
      title: graphValues["og:title"],
      description: graphValues["og:description"],
      url: graphValues["og:url"],
      site: graphValues["og:site_name"],
      image: firstImage["og:image:secure_url"] || firstImage["og:image"] || firstImage["og:image:url"],
      alt: firstImage["og:image:alt"],
    };
    const cardPreview = {
      ...graphPreview,
      title: cards["twitter:title"] || graphPreview.title,
      description: cards["twitter:description"] || graphPreview.description,
      image: cards["twitter:image"] || graphPreview.image,
      alt: cards["twitter:image:alt"] || (cards["twitter:image"] ? "" : graphPreview.alt),
      compact: cardType === "summary",
    };
    return { output, count, errors: customTags.map((entry) => entry.error), graphPreview, cardPreview };
  }

  return { pageFields, pageOptions, graphFields, graphOptions, cardFields, cardOptions, moreOptions, applies, build };
})();
