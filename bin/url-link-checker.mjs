#!/usr/bin/env node
// Copyright (c) Pascal Brand
// MIT License
import * as cheerio from 'cheerio';
import { program } from 'commander';
function getArgs(argv) {
    program
        .name('url-link-checker')
        .usage('node url-link-checker <options>')
        .description('Check all links of a url address')
        .argument('[url]', 'URL of the page to check', ['https://example.com'])
        .option('-v, --verbose', 'Enable verbose output')
        .option('--verbose-node', 'Enable verbose output for the node in case of error. To be used for debugging purposes only.')
        .option('--http-success-codes <code1,code2,...>', 'Set the HTTP error codes to consider as successful. List of codes separated by commas.', '200');
    program.parse();
    const options = program.opts();
    return { options, url: program.args[0] };
}
// https://html.spec.whatwg.org/multipage/images.html#srcset-attributes
const srcsetAttribute = (srcset) => srcset.split(',').map(s => s.trim().split(/\s+/)[0]);
// https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#set-of-space-separated-tokens
const spaceSeparatedTokens = (srcset) => srcset.split(/\s+/);
const isUrl = (content) => /^(https?:\/\/)/.test(content.trim());
const isNotDataImage = (content) => !/^data:image\//.test(content.trim());
const displayDefault = (el, tag, attr, cheerioLoad) => `<${tag} ${attr}=...>`;
const displayWithAnotherAttr = (el, tag, attr, attr2, cheerioLoad) => {
    const value2 = cheerioLoad(el).attr(attr2);
    let allAttr = value2 ? `${attr2}="${value2}"` : '';
    return `<${tag} ${allAttr} ${attr}=...>`;
};
const displayMeta = (el, tag, attr, cheerioLoad) => displayWithAnotherAttr(el, tag, attr, 'name', cheerioLoad);
const displayLink = (el, tag, attr, cheerioLoad) => displayWithAnotherAttr(el, tag, attr, 'rel', cheerioLoad);
// list of tags and attributes to search for links in the HTML
// html documentation: https://html.spec.whatwg.org/multipage/
// stackoverflow: https://stackoverflow.com/questions/2725156/complete-list-of-html-tag-attributes-which-have-a-url-value
//
// TODO: missing microdata checks
// TODO: missing checks of background images in CSS (inline and external)
// TODO: missing iframe srcdoc checks
const searchfor = [
    // https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-a-element
    { tag: 'a', attr: 'href' },
    { tag: 'a', attr: 'ping', extract: spaceSeparatedTokens },
    // <applet> was used for java plugins, is deprecated in html5 as not supported in modern browsers
    // https://html.spec.whatwg.org/multipage/image-maps.html#the-area-element
    { tag: 'area', attr: 'href' },
    { tag: 'area', attr: 'ping', extract: spaceSeparatedTokens },
    // https://html.spec.whatwg.org/multipage/media.html#the-audio-element
    { tag: 'audio', attr: 'src' },
    // https://html.spec.whatwg.org/multipage/semantics.html#the-base-element
    { tag: 'base', attr: 'href' },
    // https://html.spec.whatwg.org/multipage/grouping-content.html#the-blockquote-element
    { tag: 'blockquote', attr: 'cite' },
    // https://html.spec.whatwg.org/multipage/iframe-embed-object.html#the-button-element
    { tag: 'button', attr: 'formaction' },
    // https://html.spec.whatwg.org/multipage/grouping-content.html#the-del-element
    { tag: 'del', attr: 'cite' },
    // https://html.spec.whatwg.org/multipage/grouping-content.html#the-embed-element
    { tag: 'embed', attr: 'src' },
    // https://html.spec.whatwg.org/multipage/grouping-content.html#the-form-element
    { tag: 'form', attr: 'action' },
    // https://html.spec.whatwg.org/multipage/iframe-embed-object.html#the-iframe-element
    { tag: 'iframe', attr: 'src' },
    // https://html.spec.whatwg.org/multipage/embedded-content.html#the-img-element
    { tag: 'img', attr: 'src', test: isNotDataImage },
    { tag: 'img', attr: 'srcset', extract: srcsetAttribute },
    // https://html.spec.whatwg.org/multipage/iframe-embed-object.html#the-input-element
    { tag: 'input', attr: 'formaction' },
    { tag: 'input', attr: 'src' },
    // https://html.spec.whatwg.org/multipage/grouping-content.html#the-ins-element
    { tag: 'ins', attr: 'cite' },
    // https://html.spec.whatwg.org/multipage/semantics.html#the-link-element
    // link in head: canonical, sitemap, favicons, stylesheets, preload, prefetch, etc.
    {
        tag: 'link', attr: 'href', display: displayLink,
        except: [
            // ignore preconnect links as this is only the base url that is provided, not the full url of the resource
            // as an example, we may have a preconnect link to "https://fonts.googleapis.com" which returns a 404 when direct linked,
            // but the actual font file is loaded may be "https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Mu4mxM.woff2"
            { attr: 'rel', value: 'dns-prefetch' },
            { attr: 'rel', value: 'preconnect' }
        ]
    },
    { tag: 'link', attr: 'imagesrcset', extract: srcsetAttribute },
    // https://html.spec.whatwg.org/multipage/semantics.html#the-meta-element
    { tag: 'meta', attr: 'content', extract: srcsetAttribute, test: isUrl, display: displayMeta }, // meta: og:url, twitter:url, og:image, etc.
    // https://html.spec.whatwg.org/multipage/semantics.html#the-object-element
    { tag: 'object', attr: 'data' },
    // https://html.spec.whatwg.org/multipage/grouping-content.html#the-q-element
    { tag: 'q', attr: 'cite' },
    // https://html.spec.whatwg.org/multipage/scripting.html#the-script-element
    { tag: 'script', attr: 'src' }, // scripts: load js
    // https://html.spec.whatwg.org/multipage/embedded-content.html#the-source-element
    { tag: 'source', attr: 'src' }, // sources for video/audio/picture
    { tag: 'source', attr: 'srcset', extract: srcsetAttribute }, // sources for video/audio/picture
    // https://html.spec.whatwg.org/multipage/scripting.html#the-track-element
    { tag: 'track', attr: 'src' },
    // https://html.spec.whatwg.org/multipage/media.html#the-video-element
    { tag: 'video', attr: 'src' },
    { tag: 'video', attr: 'poster' },
];
class UrlsAccessed {
    constructor(pageUrl, options) {
        this.urls = new Map();
        this.options = options;
        this.successCodes = options.httpSuccessCodes.split(',').map((code) => parseInt(code.trim(), 10));
        this.pageUrl = pageUrl;
        this.cheerioLoad = undefined;
    }
    async init() {
        const res = await fetch(this.pageUrl);
        const html = await res.text();
        this.cheerioLoad = cheerio.load(html);
    }
    extractUrls() {
        if (!this.cheerioLoad)
            return;
        const cheerioLoad = this.cheerioLoad;
        searchfor.forEach(({ tag, attr, extract, test, display, except }) => {
            const cherioSearch = `${tag}[${attr}]`;
            const extractFn = extract || ((s) => [s.trim()]); // extract the url from the attribute value
            const testFn = test || (() => true); // test if the attribute value is a URL
            const displayFn = display || displayDefault;
            cheerioLoad(cherioSearch).each((_, el) => {
                if (cheerioLoad(el).attr(attr)) {
                    if (except && except.some(e => cheerioLoad(el).attr(e.attr) === e.value))
                        return; // skip if the element has an attribute that matches the except list
                    const urls = extractFn(cheerioLoad(el).attr(attr));
                    urls.forEach(u => {
                        if (testFn(u)) {
                            this.add(u, displayFn(el, tag, attr, cheerioLoad), el);
                        }
                    });
                }
            });
        });
    }
    async checkLinks() {
        let isSuccess = true;
        for (const [url, value] of this.urls) {
            try {
                let check = await fetch(url, { method: 'HEAD' });
                if (check.status === 405)
                    check = await fetch(url, { method: 'GET' });
                if (this.options.verbose || !this.successCodes.includes(check.status)) {
                    console.log(`[${check.status}] ${value.source.padEnd(28)} -> ${url}`);
                }
                if (this.options.verboseNode && !this.successCodes.includes(check.status)) {
                    console.log(value.el);
                }
                isSuccess = isSuccess && this.successCodes.includes(check.status);
            }
            catch (err) {
                console.log(`[ERR] ${value.source.padEnd(28)} -> ${url} (${err.message})`);
                isSuccess = false;
            }
        }
        console.log(`\nChecked ${this.urls.size} links.`);
        return isSuccess;
    }
    add(raw, source, el) {
        if (!raw || /^(#|mailto:|tel:|javascript:|android-app:|ios-app:)/.test(raw.trim()))
            return;
        try {
            this.urls.set(new URL(raw.trim(), this.pageUrl).href, { source, el });
        }
        catch { }
    }
    ;
    getUrls() {
        return this.urls;
    }
    getcheerioLoad() {
        return this.cheerioLoad;
    }
}
// TODO: replace ! with a proper check for null or undefined values
async function checkAllLinks(pageUrl, options) {
    const urls = new UrlsAccessed(pageUrl, options);
    await urls.init();
    const cheerioLoad = urls.getcheerioLoad();
    if (!cheerioLoad) {
        console.error('Failed to load the page content.');
        return false;
    }
    urls.extractUrls();
    // JSON-LD blocks
    const walkJson = (node, key = 'JSON-LD') => {
        if (typeof node === 'string' && /^https?:\/\//.test(node))
            urls.add(node, `JSON-LD (${key})`, node);
        else if (Array.isArray(node))
            node.forEach(item => walkJson(item, key));
        else if (node && typeof node === 'object')
            Object.entries(node).forEach(([k, v]) => walkJson(v, k));
    };
    cheerioLoad('script[type="application/ld+json"]').each((_, el) => {
        try {
            walkJson(JSON.parse(cheerioLoad(el).html()));
        }
        catch { }
    });
    return await urls.checkLinks();
}
const { options, url } = getArgs(process.argv);
const isSuccess = await checkAllLinks(url, options);
if (isSuccess) {
    console.log('SUCCESS: All links are valid.');
    process.exit(0);
}
else {
    console.error('FAILED: Some links are broken.');
    process.exit(1);
}
