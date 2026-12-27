# Embed Builder

Build HTML metadata and preview how a link could appear when shared. Open [Embed Builder](https://ukriu.github.io/embedbuilder/) or open `index.html` directly in a browser.

## Generate metadata

1. Fill in the page title, description, canonical URL, and share image on the **Page** tab.
2. Use **Open Graph** to override shared values or add object-specific fields. Add multiple images, videos, or audio tracks to control their order.
3. Use **X Cards** to choose a card type and enter any overrides or app and player details. Blank X title, description, and image fields use Open Graph values in the preview.
4. Copy the generated HTML into your page’s `<head>`. Replace matching tags in the existing HTML and keep the encoding declaration within the document’s first 1,024 bytes. Publish the metadata in the HTML served to crawlers and use public, absolute URLs for share images.

The preview approximates a link card. Actual layout, media playback, app links, and crawler caching depend on the platform.

### Sync matching fields

Turn on **Sync matching fields** to share titles, descriptions, and the primary image URL and alt text across **Page**, **Open Graph**, and **X Cards**. The page’s canonical URL also syncs with the Open Graph URL. When you turn it on, the most recently edited non-empty value fills the other fields. Turn it off to edit them separately.

Tabs and expandable sections show how many fields differ from their defaults. A small square marks an update made while the tab or section was hidden. Open it to clear the marker.

## Built-in fields

| Tab | Metadata |
| --- | --- |
| Page | HTML title and description, canonical link, character encoding, viewport, robots directives, site verification, HTTP-equivalent directives, referrer policy, theme colors and media queries, and mobile browser and app metadata |
| Open Graph | Base properties, locales, ordered images, video and audio with their structured properties, and type-specific fields for articles, books, profiles, music, video, and payment links |
| X Cards | Summary, large-image summary, player, and app cards with title, description, image and alt text, site and creator attribution, stream details, and iPhone, iPad, and Google Play fields |
| More tags | Facebook, Pinterest, App Links, and custom `<meta>` elements |

For Open Graph with an RDFa parser, declare the prefixes you use on the target page. For example, an article can use `<html lang="en" prefix="og: https://ogp.me/ns# article: https://ogp.me/ns/article#">`. The Open Graph reference lists the namespace for each object type.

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
- [The Open Graph protocol](https://ogp.me/)
- [Facebook sharing markup](https://developers.facebook.com/documentation/sharing/webmasters)
- [X Cards markup reference archive](https://arquivo.pt/wayback/20251210200802/https://developer.x.com/en/docs/x-for-websites/cards/overview/markup)
- [Apple Safari meta tags](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html)
- [App Links metadata](https://applinks.org/documentation/)

## Development

The app is static HTML, CSS, and JavaScript. Run `npm test` with Node.js 20 or newer to check the metadata generator.
