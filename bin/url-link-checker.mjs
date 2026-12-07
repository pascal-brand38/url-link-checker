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
class UrlsAccessed {
    constructor(pageUrl) {
        this.urls = new Map();
        this.pageUrl = pageUrl;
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
}
// TODO: replace 'any' with a proper type for the 'raw' parameter
// TODO: replace ! with a proper check for null or undefined values
async function checkAllLinks(pageUrl) {
    const res = await fetch(pageUrl);
    const html = await res.text();
    const cherioLoad = cheerio.load(html);
    const urls = new UrlsAccessed(pageUrl);
    // 1. Anchors, canonical, favicons, stylesheets
    cherioLoad('a[href], link[href]').each((_, el) => {
        const label = cherioLoad(el).attr('itemprop') || cherioLoad(el).attr('rel') || el.tagName;
        urls.add(cherioLoad(el).attr('href'), `<${el.tagName}> (${label})`);
    });
    // 2. Images, scripts, media, iframes
    // TODO: missing srcset for <img> and <source>
    cherioLoad('img[src], script[src], video[src], source[src], iframe[src]').each((_, el) => {
        const label = cherioLoad(el).attr('itemprop') || el.tagName;
        urls.add(cherioLoad(el).attr('src'), `<${el.tagName}> (${label})`);
    });
    cherioLoad('img[srcset], source[srcset]').each((_, el) => {
        const urlsInSrcset = cherioLoad(el).attr('srcset').split(',').map(s => s.trim().split(/\s+/)[0]);
        urlsInSrcset.forEach(u => urls.add(u, `<${el.tagName}> (srcset)`));
    });
    // 3. Microdata itemtype, itemid, and <meta content="...">
    cherioLoad('[itemtype]').each((_, el) => {
        cherioLoad(el).attr('itemtype').split(/\s+/).forEach(u => urls.add(u, 'Microdata itemtype'));
    });
    cherioLoad('[itemid]').each((_, el) => urls.add(cherioLoad(el).attr('itemid'), 'Microdata itemid'));
    cherioLoad('meta[content]').each((_, el) => {
        const content = cherioLoad(el).attr('content');
        if (/^(https?:\/\/|\/)/.test(content)) {
            const label = cherioLoad(el).attr('itemprop') || cherioLoad(el).attr('property') || cherioLoad(el).attr('name') || 'meta';
            urls.add(content, `<meta> (${label})`);
        }
    });
    // 4. JSON-LD blocks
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
    // 5. Verify HTTP status for all extracted URLs
    let error = false;
    for (const [url, source] of urls.getUrls()) {
        try {
            let check = await fetch(url, { method: 'HEAD' });
            if (check.status === 405)
                check = await fetch(url, { method: 'GET' });
            console.log(`[${check.status}] ${source.padEnd(28)} -> ${url}`);
            error = error || (check.status !== 200);
        }
        catch (err) {
            console.log(`[ERR] ${source.padEnd(28)} -> ${url} (${err.message})`);
            error = true;
        }
    }
    if (error) {
        console.log('FAILED: Some links are broken or unreachable.');
    }
    else {
        console.log('SUCCESS: All links are reachable.');
    }
}
const { options, url } = getArgs(process.argv);
console.log('Options:', options);
console.log('Url:', url);
await checkAllLinks(url);
