# url-link-checker

Extract and validate all HTML links on a webpage from the command line.
This is especially useful to check your website links are all valid. This is not a so straightforward task, especially links in the `head` (`og:`, `canonical`, `JSON-LD`),
and links that are not loaded by all the browsers (on `picture` and `srcset`).

Such a tool ensures your website is correct.

```bash
```

## Features

- **Comprehensive HTML Link Extraction**: Scans over 25 HTML tag/attribute combinations based on the WHATWG HTML Living Standard (including `href`, `src`, `srcset`, `imagesrcset`, `ping`, `poster`, `cite`, `action`, `formaction`, `data`, and OpenGraph/Twitter `<meta>` tags).
- **Smart URL Handling**:
  - Resolves relative URLs against the base page URL.
  - Parses multi-URL attributes like `srcset` and space-separated `ping` tokens.
  - Ignores non-HTTP schemes (`#`, `mailto:`, `tel:`, `javascript:`), inline `data:image/` URIs,
- **Resilient HTTP Checking**: Uses lightweight `HEAD` requests to check link availability and automatically falls back to `GET` if a server returns `405 Method Not Allowed`.
- **Customizable Success Criteria**: Configure which HTTP status codes are treated as valid (defaults to `200`).

## Current Limitations

- **Single-page only**: Checks links on the target URL only; does not recursively crawl neither linked pages nor sitemap.
- **Static HTML only**: Does not execute JavaScript, so client-side rendered links are not detected.
- **No CSS or Microdata parsing**: Ignores URLs inside inline styles and external stylesheets (`background-image`), Microdata attributes (`itemid`, `itemprop`), and `<iframe srcdoc>`.
- **No check on** `<link rel="preconnect">` or `<link rel="dns-fetch">`.
- **Fail on when cross-origin** browser requests are blocked by the server.

## Prerequisites

- **Node.js** (v18+ recommended for native `fetch` support)

## Installation

```bash
npm install -g url-link-checker
```

## Usage

```bash
url-link-checker [options] [url]
```

### Arguments

| Argument | Description | Default |
| :--- | :--- | :--- |
| `[url]` | The URL of the webpage to inspect | `https://example.com` |

### Options

| Flag | Description | Default |
| :--- | :--- | :--- |
| `-v, --verbose` | Print status results for **all** checked links (not just failures) | `false` |
| `--verbose-node` | Output the full Cheerio DOM node details when a link check fails (useful for debugging) | `false` |
| `--http-success-codes <codes>` | Comma-separated list of HTTP status codes to treat as successful | `200` |
| `-h, --help` | Display help information | — |

### Examples

**Check a webpage with default settings (only logs broken links):**
```bash
node url-link-checker https://example.com
```

**Enable verbose logging to see every extracted URL:**
```bash
node url-link-checker -v https://example.com
```

**Allow redirects (`301`, `302`) and rate-limited (`429`) responses as valid:**
```bash
node url-link-checker --http-success-codes 200,301,302,429 https://example.com
```

**Debug broken links by inspecting the underlying HTML elements:**
```bash
node url-link-checker --verbose-node https://example.com
```

**Default mode (all links succeed):**
```text
$ node url-link-checker https://example.com

Checked 1 link.
```

**Default mode (broken links found):**
```text
$ node url-link-checker https://example.com
[404] <a href=...>                 -> https://example.com
[ERR] <img src=...>                -> https://example.org (fetch failed)

Checked 14 links.
```

**Verbose mode (`-v`):**
```text
\$ node url-link-checker -v https://example.com
[200] <link href=...>              -> https://example.com
[200] <script src=...>             -> https://example.com
[404] <a href=...>                 -> https://example.com

Checked 3 links.
```

## Supported HTML Elements & Attributes

The tool inspects the following tags and attributes:

- **Navigation & Links**: `<a href>`, `<a ping>`, `<area href>`, `<area ping>`, `<base href>`, `<link href>` (excluding `rel="preconnect"`), `<link imagesrcset>`
- **Media & Embeds**: `<img src>`, `<img srcset>`, `<source src>`, `<source srcset>`, `<video src>`, `<video poster>`, `<audio src>`, `<track src>`, `<iframe src>`, `<embed src>`, `<object data>`
- **Forms & Scripts**: `<form action>`, `<button formaction>`, `<input formaction>`, `<input src>`, `<script src>`
- **Quotes, Edits & Metadata**: `<blockquote cite>`, `<q cite>`, `<del cite>`, `<ins cite>`, `<meta content>` (when value starts with `http://` or `https://`)

## Known Limitations & Roadmap

- Microdata attributes (`itemid`, `itemprop`, etc.) are not currently checked.
- Inline and external CSS `background-image` URLs are not parsed.
- `<iframe srcdoc>` embedded HTML content is not traversed.

## License

MIT License — Copyright (c) Pascal Brand
