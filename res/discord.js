"use strict";

const DiscordEmbed = (() => {
  const fields = [
    { key: "mode", label: "Discord preview", options: [["", "Standard Open Graph"], ["inline", "Inline component embed"], ["linked", "Linked component JSON"]] },
    { key: "source", label: "Component content", options: [["", "Build from shared details"], ["visual", "Visual component editor"], ["json", "Custom component JSON"]] },
    { key: "title", label: "Component title", placeholder: "Uses Open Graph title when blank" },
    { key: "description", label: "Component description", multiline: true, wide: true, placeholder: "Uses Open Graph description when blank. Discord markdown supported." },
    { key: "image", label: "Component image URL", type: "url" },
    { key: "alt", label: "Component image alt text" },
    { key: "accent", label: "Component accent color", type: "color", placeholder: "Uses page theme color when blank" },
    { key: "spoiler", label: "Spoiler", options: [["", "Off"], ["true", "On"]] },
    { key: "button", label: "Link button label", placeholder: "Open page" },
    { key: "url", label: "Link button URL", type: "url", placeholder: "Uses Open Graph URL when blank" },
    { key: "href", label: "Component JSON URL", type: "url", wide: true, hint: "Host the downloaded JSON on the page’s domain, a parent domain, or a subdomain." },
    { key: "payload", label: "Component JSON", multiline: true, wide: true, placeholder: '{"component":{"type":17,"components":[{"type":10,"content":"Hello!"}]}}' },
  ];
  const options = [
    { id: "standard", label: "Standard preview additions", fields: [
      { key: "og:pubdate", label: "Publish date", placeholder: "2026-12-28T12:00:00Z" },
      { key: "video-json", label: "VideoObject JSON-LD", multiline: true, wide: true, hint: "Optional top-level schema.org VideoObject. Discord reads its name, description, embedUrl, thumbnailUrl, and uploadDate." },
      { key: "oembed", label: "oEmbed JSON URL", type: "url", hint: "Host an oEmbed response to provide an author or linked provider." },
    ] },
  ];
  const bytes = (text) => new TextEncoder().encode(text).length;
  const serialize = (value) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) =>
    "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"));
  const attribute = (text) => text.replace(/[&"<>]/g, (character) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" }[character]));
  function httpURL(value) {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && url.href.length <= 2048 ? url : null;
    } catch {
      return null;
    }
  }

  function validate(payload) {
    const errors = [];
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        Object.keys(payload).length !== 1 || payload.component?.type !== 17) {
      return ["The payload must contain a single component property with a type 17 Container."];
    }
    let count = 0;
    let mediaCount = 0;
    const allowed = [1, 2, 9, 10, 11, 12, 14, 17, 24, 25, 26];
    function visit(node, root = false) {
      count++;
      if (count > 40) return;
      if (!node || typeof node !== "object" || !allowed.includes(node.type)) {
        errors.push("Use only component types supported in Discord link previews.");
        return;
      }
      if (node.type === 17) {
        if (!root) errors.push("Containers cannot be nested.");
        if (node.accent_color != null && (!Number.isInteger(node.accent_color) || node.accent_color < 0 || node.accent_color > 0xffffff)) {
          errors.push("Container accent_color must be an integer from 0 to 16777215.");
        }
      }
      if ([1, 9, 17].includes(node.type) && (!Array.isArray(node.components) || !node.components.length)) {
        errors.push("Layout components need a non-empty components array.");
      }
      const children = { 1: [2, 25], 9: [10], 17: [1, 9, 10, 12, 14, 24] }[node.type];
      if (children && Array.isArray(node.components) && node.components.some(child => !children.includes(child?.type))) {
        errors.push("A layout contains a component type that is not allowed in that position.");
      }
      if (node.type === 1 && node.components?.length > 5) errors.push("Action Rows support at most 5 buttons or menus.");
      if (node.type === 9 && node.components?.length > 3) errors.push("Sections support at most 3 Text Displays.");
      if (node.spoiler !== undefined && typeof node.spoiler !== "boolean") errors.push("Spoiler must be true or false.");
      if (node.type === 10 && (typeof node.content !== "string" || !node.content.trim() || node.content.length > 4000)) {
        errors.push("Text Display content must contain 1 to 4000 characters.");
      }
      if ([2, 26].includes(node.type)) {
        const keys = ["id", "type", "url", "style", "label", "emoji", "disabled", ...(node.type === 26 ? ["description"] : [])];
        if (node.style !== (node.type === 2 ? 5 : 3) || Object.keys(node).some(key => !keys.includes(key))) {
          errors.push("Buttons must use link style 5. Menu Action Items must use link style 3, with only documented keys.");
        }
        if (!httpURL(node.url) || node.url.length > 512) errors.push("Link actions need an HTTP or HTTPS URL of at most 512 characters.");
        if (node.emoji !== undefined) {
          const icon = node.emoji;
          if (!icon || typeof icon !== "object" || Array.isArray(icon) ||
              Object.keys(icon).some(key => !["name", "id", "animated"].includes(key)) ||
              (icon.id != null && (typeof icon.id !== "string" || !/^\d+$/.test(icon.id))) ||
              (icon.name != null && (typeof icon.name !== "string" || /<a?:[^>]+>/.test(icon.name))) ||
              (!icon.id && !icon.name) ||
              (icon.animated !== undefined && typeof icon.animated !== "boolean")) {
            errors.push("Emoji must use a name or Unicode character, a separate numeric custom emoji ID, and an optional boolean animated flag. Do not paste <:name:id> into these fields.");
          }
        }
        if (node.type === 2 && !node.label && !node.emoji) errors.push("Buttons need a label or emoji.");
        if (node.label !== undefined && (typeof node.label !== "string" || node.label.length > 80)) errors.push("Action labels must be at most 80 characters.");
      }
      if (node.type === 9 && ![2, 11, 25].includes(node.accessory?.type)) errors.push("A Section needs a Thumbnail, link Button, or Overflow Menu accessory.");
      if (node.type === 11) {
        if (!httpURL(node.media?.url)) errors.push("Thumbnails need an HTTP or HTTPS media URL.");
        if (node.size !== undefined && ![0, 1, 2, 3, 4].includes(node.size)) {
          errors.push("Thumbnail size must be a Discord preset from 0 to 4.");
        }
      }
      if (node.type === 12) {
        if (!Array.isArray(node.items) || !node.items.length) errors.push("Media Galleries need media items.");
        else {
          mediaCount += node.items.length;
          for (const item of node.items) {
            if (!httpURL(item?.media?.url)) errors.push("Gallery media need HTTP or HTTPS URLs of at most 2048 characters.");
          }
        }
      }
      if (node.type === 24) {
        if (!Array.isArray(node.items) || !node.items.length || node.items.length > 10) errors.push("Collapsibles need 1 to 10 items.");
        else for (const item of node.items) {
          if (!item || typeof item !== "object") { errors.push("Collapsible items must be objects."); continue; }
          if (typeof item.label !== "string" || !item.label.length || item.label.length > 100) errors.push("Collapsible item labels need 1 to 100 characters.");
          if (!Array.isArray(item.components) || !item.components.length) errors.push("Collapsible items need components.");
          else for (const child of item.components) {
            if (![1, 9, 10, 12, 14].includes(child?.type)) errors.push("Unsupported component inside a Collapsible item.");
            visit(child);
          }
        }
      }
      if (node.type === 25) {
        if (!Array.isArray(node.groups) || !node.groups.length || node.groups.length > 8) errors.push("Overflow Menus need 1 to 8 groups.");
        else {
          let actions = 0;
          for (const group of node.groups) {
            if (!group || typeof group !== "object") { errors.push("Overflow groups must be objects."); continue; }
            if (!Array.isArray(group.components) || !group.components.length) errors.push("Overflow groups need Menu Action Items.");
            else for (const child of group.components) {
              if (child?.type !== 26) errors.push("Overflow groups contain only Menu Action Items.");
              actions++;
              visit(child);
            }
          }
          if (actions > 8) errors.push("Overflow Menus support at most 8 actions.");
        }
      }
      if (Array.isArray(node.components)) for (const child of node.components) visit(child);
      if (node.accessory) visit(node.accessory);
    }
    visit(payload.component, true);
    if (count > 40) errors.push("A component embed supports at most 40 components, including its Container.");
    if (mediaCount > 10) errors.push("A component embed supports at most 10 gallery items in total.");
    return [...new Set(errors)];
  }

  function build(values, standard, shared, page, cards, visualPayload) {
    const errors = [];
    const warnings = [];
    const tags = [];
    const preview = {
      ...shared,
      title: shared.title || cards["twitter:title"] || (page.title && page.description ? page.title : ""),
      description: shared.description || cards["twitter:description"] || (page.title && page.description ? page.description : ""),
      image: shared.image || cards["twitter:image"],
      alt: shared.alt || cards["twitter:image:alt"],
      compact: !["summary_large_image", "photo", "player"].includes(cards["twitter:card"]),
    };
    if (standard["og:pubdate"]) {
      const date = standard["og:pubdate"];
      if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(date) || Number.isNaN(Date.parse(date))) {
        errors.push("Use a full RFC 3339 publish date with time and timezone.");
      } else tags.push('<meta property="og:pubdate" content="' + attribute(date) + '">');
    }
    if (standard["video-json"]) {
      try {
        const video = JSON.parse(standard["video-json"]);
        if (video?.["@type"] !== "VideoObject" || !["https://schema.org", "https://schema.org/", "http://schema.org", "http://schema.org/"].includes(video["@context"])) {
          errors.push("Use a top-level schema.org VideoObject for video JSON-LD.");
        } else tags.push('<script type="application/ld+json">\n' + serialize(video) + '\n</script>');
      } catch { errors.push("Enter valid VideoObject JSON-LD."); }
    }
    if (standard.oembed) {
      if (!httpURL(standard.oembed)) errors.push("Use an absolute HTTP or HTTPS oEmbed URL.");
      else tags.push('<link rel="alternate" type="application/json+oembed" href="' + attribute(standard.oembed) + '">');
    }
    if (page["theme-color"] && !/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(page["theme-color"])) warnings.push("Discord theme colors require #RRGGBB or #RRGGBBAA.");
    if (bytes(preview.title || "") > 70) warnings.push("Discord trims standard preview titles over 70 UTF-8 bytes.");
    if (bytes(preview.description || "") > 350) warnings.push("Discord trims standard descriptions over 350 UTF-8 bytes.");
    const componentMode = Boolean(values.mode);
    let payload;
    let json = "";
    let size = 0;
    if (componentMode) {
      if (!shared.title || !shared.image || !shared.url) warnings.push("Fill in Open Graph title, image, and URL for the fallback preview.");
      if (values.source === "visual") {
        payload = visualPayload;
      } else if (values.source === "json") {
        try { payload = JSON.parse(values.payload); } catch { errors.push("Enter valid component JSON."); }
      } else {
        const title = values.title || preview.title;
        const description = values.description || preview.description;
        const image = values.image || preview.image;
        const alt = values.alt || preview.alt;
        const components = [];
        if (title || description) components.push({ type: 10, content: [title && "# " + title, description].filter(Boolean).join("\n") });
        if (image) components.push({ type: 12, items: [{ media: { url: image }, ...(alt && { description: alt }) }] });
        if (values.button || values.url) components.push({ type: 1, components: [{ type: 2, style: 5, label: values.button || "Open page", url: values.url || shared.url }] });
        const color = values.accent || page["theme-color"];
        payload = { component: { type: 17, components, ...(values.spoiler === "true" && { spoiler: true }) } };
        if (color) {
          if (!/^#[\da-f]{6}$/i.test(color)) errors.push("Component accent colors require #RRGGBB.");
          else payload.component.accent_color = parseInt(color.slice(1), 16);
        }
      }
      if (payload !== undefined) {
        errors.push(...validate(payload));
        json = serialize(payload);
        size = bytes(json);
        if (size > 3000) errors.push("The escaped component payload exceeds Discord’s 3000-byte limit.");
      }
      if (values.mode === "linked") {
        const linked = httpURL(values.href);
        const origin = httpURL(shared.url || page.canonical);
        if (!linked) errors.push("Enter an absolute HTTP or HTTPS component JSON URL.");
        else if (!origin) errors.push("Enter the page’s canonical or Open Graph URL to check the JSON host.");
        else if (!(linked.hostname === origin.hostname || linked.hostname.endsWith("." + origin.hostname) || origin.hostname.endsWith("." + linked.hostname))) {
          errors.push("Component JSON must be on the page’s host, a subdomain, or its parent domain.");
        }
      }
      if (!errors.length) {
        if (values.mode === "linked") tags.push('<link rel="discord:component-embed" type="application/json" href="' + attribute(values.href) + '">');
        else tags.push('<script id="discord:component-embed" type="application/json">' + json + '</script>');
      }
    }
    return { tags, errors, warnings, payload, json, size, preview, componentMode };
  }

  return { fields, options, build, serialize, validate };
})();
