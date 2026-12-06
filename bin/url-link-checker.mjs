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
async function checkAllLinks(pageUrl) {
    const res = await fetch(pageUrl);
    const html = await res.text();
    const $ = cheerio.load(html);
    const urls = new Map();
    const add = (raw, source) => {
        if (!raw || /^(#|mailto:|tel:|javascript:)/.test(raw.trim()))
            return;
        try {
            urls.set(new URL(raw.trim(), pageUrl).href, source);
        }
        catch { }
    };
    // 1. Anchors, canonical, favicons, stylesheets
    $('a[href], link[href]').each((_, el) => {
        const label = $(el).attr('itemprop') || $(el).attr('rel') || el.tagName;
        add($(el).attr('href'), `<${el.tagName}> (${label})`);
    });
    // 2. Images, scripts, media, iframes
    $('img[src], script[src], video[src], source[src], iframe[src]').each((_, el) => {
        const label = $(el).attr('itemprop') || el.tagName;
        add($(el).attr('src'), `<${el.tagName}> (${label})`);
    });
    // 3. Microdata itemtype, itemid, and <meta content="...">
    $('[itemtype]').each((_, el) => {
        $(el).attr('itemtype').split(/\s+/).forEach(u => add(u, 'Microdata itemtype'));
    });
    $('[itemid]').each((_, el) => add($(el).attr('itemid'), 'Microdata itemid'));
    $('meta[content]').each((_, el) => {
        const content = $(el).attr('content');
        if (/^(https?:\/\/|\/)/.test(content)) {
            const label = $(el).attr('itemprop') || $(el).attr('property') || $(el).attr('name') || 'meta';
            add(content, `<meta> (${label})`);
        }
    });
    // 4. JSON-LD blocks
    const walkJson = (node, key = 'JSON-LD') => {
        if (typeof node === 'string' && /^https?:\/\//.test(node))
            add(node, `JSON-LD (${key})`);
        else if (Array.isArray(node))
            node.forEach(item => walkJson(item, key));
        else if (node && typeof node === 'object')
            Object.entries(node).forEach(([k, v]) => walkJson(v, k));
    };
    $('script[type="application/ld+json"]').each((_, el) => {
        try {
            walkJson(JSON.parse($(el).html()));
        }
        catch { }
    });
    // 5. Verify HTTP status for all extracted URLs
    for (const [url, source] of urls) {
        try {
            let check = await fetch(url, { method: 'HEAD' });
            if (check.status === 405)
                check = await fetch(url, { method: 'GET' });
            console.log(`[${check.status}] ${source.padEnd(28)} -> ${url}`);
        }
        catch (err) {
            console.log(`[ERR] ${source.padEnd(28)} -> ${url} (${err.message})`);
        }
    }
}
const { options, url } = getArgs(process.argv);
console.log('Options:', options);
console.log('Url:', url);
await checkAllLinks(url);
