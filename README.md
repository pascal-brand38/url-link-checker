# url-link-checker

Validate all HTML links on a webpage from the command line.
This is especially useful to check your website links are all valid. This is not a so straightforward task, especially links in the `head` (`og:`, `canonical`, `JSON-LD`),
and links that are not loaded by all the browsers (on `picture` and `srcset`).

Such a tool ensures your website is correct.

Here is a successfull test, where all links are good:
```bash
$ url-link-checker https://www.google.com

Checked 14 links.
SUCCESS: All links are valid.
```

Here is an example with `https://www.office-tourisme-usa.com/etat/new-york` having broken links to fix:
```bash
$ url-link-checker https://www.office-tourisme-usa.com/etat/new-york/ --http-success-codes 200,403,429
[404] <a href=...>                 -> https://www.office-tourisme-usa.com/?post_type=content&p=6178
[404] <a href=...>                 -> https://www.office-tourisme-usa.com/?post_type=content&p=4146
[404] <a href=...>                 -> https://www.office-tourisme-usa.com/?post_type=content&p=4122
[404] <a href=...>                 -> https://www.office-tourisme-usa.com/?post_type=content&p=4131

Checked 279 links.
FAILED: Some links are broken.
```

## Features

- **Comprehensive HTML Link Extraction**: Scans over 25 HTML tag/attribute combinations based on the WHATWG HTML Living Standard (including `href`, `src`, `srcset`, `imagesrcset`, `ping`, `poster`, `cite`, `action`, `formaction`, `data`, and OpenGraph/Twitter `<meta>` tags).
- **Smart URL Handling**:
  - Resolves relative URLs against the base page URL.
  - Parses multi-URL attributes like `srcset` and space-separated `ping` tokens.
  - Ignores non-HTTP schemes (`#`, `mailto:`, `tel:`, `javascript:`, `android-app:` and `ios-app:`), inline `data:image/` URIs,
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

## License

MIT License — Copyright (c) Pascal Brand
