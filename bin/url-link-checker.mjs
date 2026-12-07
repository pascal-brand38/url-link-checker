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
        .argument('[url]', 'URL of the page to check');
    program.parse();
    const options = program.opts();
    return { options, url: program.args[0] || 'https://example.com' };
}
const srcsetExtract = (srcset) => srcset.split(',').map(s => s.trim().split(/\s+/)[0]);
const isUrl = (content) => /^(https?:\/\/)/.test(content.trim());
const isNotDataImage = (content) => !/^data:image\//.test(content.trim());
// TODO: missing microdata checks
const searchfor = [
    { tag: 'a', attr: 'href' }, // anchors
    { tag: 'audio', attr: 'src' }, // audios
    { tag: 'iframe', attr: 'src' }, // iframes
    { tag: 'img', attr: 'src', test: isNotDataImage }, // images
    { tag: 'img', attr: 'srcset', extract: srcsetExtract }, // images
    { tag: 'link', attr: 'href' }, // link in head: canonical, sitemap, favicons, stylesheets, preload, prefetch, etc.
    { tag: 'meta', attr: 'content', extract: srcsetExtract, test: isUrl }, // meta: og:url, twitter:url, og:image, etc.
    { tag: 'script', attr: 'src' }, // scripts: load js
    { tag: 'source', attr: 'src' }, // sources for video/audio/picture
    { tag: 'source', attr: 'srcset', extract: srcsetExtract }, // sources for video/audio/picture
    { tag: 'video', attr: 'src' }, // videos
];
class UrlsAccessed {
    constructor(pageUrl) {
        this.urls = new Map();
        this.pageUrl = pageUrl;
        this.cherioLoad = undefined;
    }
    async init() {
        const res = await fetch(this.pageUrl);
        const html = await res.text();
        this.cherioLoad = cheerio.load(html);
    }
    extractUrls() {
        if (!this.cherioLoad)
            return;
        const cherioLoad = this.cherioLoad;
        searchfor.forEach(({ tag, attr, extract, test }) => {
            const cherioSearch = `${tag}[${attr}]`;
            const extractFn = extract || ((s) => [s]); // extract the url from the attribute value
            const testFn = test || (() => true); // test if the attribute value is a URL
            cherioLoad(cherioSearch).each((_, el) => {
                if (cherioLoad(el).attr(attr)) {
                    const urls = extractFn(cherioLoad(el).attr(attr));
                    urls.forEach(u => {
                        if (testFn(u)) {
                            this.add(u, `<${tag} ${attr}=...>`);
                        }
                    });
                }
            });
        });
    }
    async checkLinks() {
        let isSuccess = true;
        for (const [url, source] of this.urls) {
            try {
                let check = await fetch(url, { method: 'HEAD' });
                if (check.status === 405)
                    check = await fetch(url, { method: 'GET' });
                console.log(`[${check.status}] ${source.padEnd(28)} -> ${url}`);
                isSuccess = isSuccess && (check.status === 200);
            }
            catch (err) {
                console.log(`[ERR] ${source.padEnd(28)} -> ${url} (${err.message})`);
                isSuccess = false;
            }
        }
        return isSuccess;
    }
    add(raw, source) {
        if (!raw || /^(#|mailto:|tel:|javascript:)/.test(raw.trim()))
            return;
        try {
            this.urls.set(new URL(raw.trim(), this.pageUrl).href, source);
        }
        catch { }
    }
    ;
    getUrls() {
        return this.urls;
    }
    getCherioLoad() {
        return this.cherioLoad;
    }
}
// TODO: replace 'any' with a proper type for the 'raw' parameter
// TODO: replace ! with a proper check for null or undefined values
async function checkAllLinks(pageUrl) {
    const urls = new UrlsAccessed(pageUrl);
    await urls.init();
    const cherioLoad = urls.getCherioLoad();
    if (!cherioLoad) {
        console.error('Failed to load the page content.');
        return false;
    }
    urls.extractUrls();
    // JSON-LD blocks
    const walkJson = (node, key = 'JSON-LD') => {
        if (typeof node === 'string' && /^https?:\/\//.test(node))
            urls.add(node, `JSON-LD (${key})`);
        else if (Array.isArray(node))
            node.forEach(item => walkJson(item, key));
        else if (node && typeof node === 'object')
            Object.entries(node).forEach(([k, v]) => walkJson(v, k));
    };
    cherioLoad('script[type="application/ld+json"]').each((_, el) => {
        try {
            walkJson(JSON.parse(cherioLoad(el).html()));
        }
        catch { }
    });
    return await urls.checkLinks();
}
const { options, url } = getArgs(process.argv);
console.log('Options:', options);
console.log('Url:', url);
const isSuccess = await checkAllLinks(url);
if (isSuccess) {
    console.log('SUCCESS: All links are valid.');
    process.exit(0);
}
else {
    console.error('FAILED: Some links are broken.');
    process.exit(1);
}
