# Embed Builder

Build HTML metadata and preview how a link could appear when shared. Open [Embed Builder](https://ukriu.github.io/embedbuilder/) or open `index.html` directly in a browser.

## Generate metadata

1. Fill in the page title, description, canonical URL, and share image on the **Page** tab.
2. Use **Open Graph** to override shared values or add object-specific fields. Add multiple images, videos, or audio tracks to control their order.
3. Use **X Cards** to choose a card type and enter any overrides or app and player details. Blank X title, description, and image fields use Open Graph values in the preview.
4. Use **Discord** for component embeds and Discord-specific preview additions.
5. Copy the generated HTML into your page’s `<head>`. Replace matching tags in the existing HTML and keep the encoding declaration within the document’s first 1,024 bytes. Publish the metadata in the HTML served to crawlers and use public, absolute URLs for share images.

The preview approximates a link card. Actual layout, media playback, app links, and crawler caching depend on the platform.

### Sync matching fields

Turn on **Sync matching fields** to share titles, descriptions, and the primary image URL and alt text across **Page**, **Open Graph**, **X Cards**, and the **Discord** component fields. The page’s canonical URL also syncs with the Open Graph URL. When you turn it on, the most recently edited non-empty value fills the other fields. Turn it off to edit them separately.

Tabs and expandable sections show how many fields differ from their defaults. A small square marks an update made while the tab or section was hidden. Open it to clear the marker.

## Built-in fields

| Tab | Metadata |
| --- | --- |
| Page | HTML title and description, canonical link, character encoding, viewport, robots directives, site verification, HTTP-equivalent directives, referrer policy, theme colors and media queries, and mobile browser and app metadata |
| Open Graph | Base properties, locales, ordered images, video and audio with their structured properties, and type-specific fields for articles, books, profiles, music, video, and payment links |
| X Cards | Summary, large-image summary, player, and app cards with title, description, image and alt text, site and creator attribution, stream details, and iPhone, iPad, and Google Play fields |
| Discord | Standard preview additions, inline and linked component embeds, custom component JSON, publish dates, oEmbed discovery, and VideoObject JSON-LD |
| More tags | Facebook, Pinterest, App Links, and custom `<meta>` elements |

For Open Graph with an RDFa parser, declare the prefixes you use on the target page. For example, an article can use `<html lang="en" prefix="og: https://ogp.me/ns# article: https://ogp.me/ns/article#">`. The Open Graph reference lists the namespace for each object type.

## Discord previews

**Standard Open Graph** uses the existing Page, Open Graph, and X Cards output. Set the site name in Open Graph, accent color on Page, and card layout in X Cards. The Object type suggestions include Discord’s `rich`, `video`, and `instapp:photo` types. The X Card selector includes Discord’s `photo` layout.

Choose **Inline component embed** to generate a Container with shared title and description, an image, an optional link button, accent color, and spoiler setting. Blank component fields inherit the Open Graph preview. The sync toggle copies matching values in both directions.

Choose **Linked component JSON** to output the discovery link and download `discord-embed.json`. Upload the downloaded file at the URL entered in the editor. The host must match the page, a parent domain, or a subdomain.

Choose **Visual component editor**, or press **Edit visually**, to turn the current payload into editable components. Add multiple button rows, up to five buttons or overflow menus per row, media galleries with multiple images or video URLs, sections with a thumbnail/button/menu accessory, text blocks, separators, and collapsible groups. Overflow menus have editable groups and link actions. Each item can be moved up or down, duplicated, and removed. The forms include labels, emoji, custom emoji IDs, disabled states, alt text, spoilers, separator spacing, and expanded states. Limits are checked across the entire embed before export.

Visual mode copies the current layout when opened for the first time. Its content can then be edited directly. You can switch between visual and JSON editing using the export panel buttons. Switching to visual mode from valid JSON preserves the supported component fields.

Use **Edit as custom JSON** to extend the generated layout, or select **Custom component JSON** to paste a payload. Supported types include Action Rows, link Buttons, Sections, Text Displays, Thumbnails, Media Galleries, Separators, a root Container, Collapsibles, Overflow Menus, and link Menu Action Items. The editor checks common payload errors, component and media counts, and the 3,000-byte UTF-8 limit after escaping and minification. Invalid component payloads are excluded from the HTML output.

The component preview approximates the layout and shows markdown as source text. Linked payloads use the local JSON shown by the builder. The preview does not fetch the uploaded JSON or verify crawler access. Standard Discord previews reuse Open Graph and X metadata and approximate the first image.

Publish the generated tags and payload in the HTML your server returns, inside `<head>`. Keep Open Graph metadata available as a fallback. Use [Discord’s Embed Debugger](https://discord.com/developers/embeds) to check actual rendering and media access. Discord caches link previews, so a changed query string can help when testing changes.

## Custom tags

In **More tags**, open **Custom meta tags** and add a row for each tag. Use one `attribute=value` entry per line and enter values without enclosing quotes. Use `name`, `property`, `http-equiv`, `itemprop`, or `charset` to identify the tag. Include `content=` when the content is intentionally empty.

```text
name=application-name
content=My application
lang=en
```

This generates `<meta name="application-name" content="My application" lang="en">`. Use additional rows for repeated values. Select **Omit** under **Page → Browser settings → Character encoding** to supply a custom charset declaration.

## References

- [HTML metadata in the WHATWG HTML Standard](https://html.spec.whatwg.org/multipage/semantics.html#the-meta-element)
- [HTML metadata extensions](https://wiki.whatwg.org/wiki/MetaExtensions)
- [Google Search metadata and directives](https://developers.google.com/search/docs/crawling-indexing/special-tags)
- [Discord link previews](https://docs.discord.com/developers/link-previews/overview)
- [Discord component embeds](https://docs.discord.com/developers/link-previews/component-embeds)
- [Discord component reference](https://docs.discord.com/developers/components/reference)
- [The Open Graph protocol](https://ogp.me/)
- [Facebook sharing markup](https://developers.facebook.com/documentation/sharing/webmasters)
- [X Cards markup reference archive](https://arquivo.pt/wayback/20251210200802/https://developer.x.com/en/docs/x-for-websites/cards/overview/markup)
- [Apple Safari meta tags](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html)
- [App Links metadata](https://applinks.org/documentation/)

## Development

The app is static HTML, CSS, and JavaScript. Run `npm test` with Node.js 20 or newer to check the metadata generator.
