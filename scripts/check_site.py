#!/usr/bin/env python3
"""Check the generated public site's crawlability, metadata, links and assets."""
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urlsplit, unquote
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / "dist"
ORIGIN = "https://www.chambre17.com"
class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags, self.ids, self.schemas = [], set(), []
        self.title, self.h1, self.lang = "", 0, None
        self.in_title, self.in_json, self.json_text = False, False, ""
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if "id" in attrs: self.ids.add(attrs["id"])
        if tag == "html": self.lang = attrs.get("lang")
        if tag == "h1": self.h1 += 1
        if tag == "title": self.in_title = True
        if tag == "script" and attrs.get("type") == "application/ld+json": self.in_json, self.json_text = True, ""
    def handle_data(self, data):
        if self.in_title: self.title += data
        if self.in_json: self.json_text += data
    def handle_endtag(self, tag):
        if tag == "title": self.in_title = False
        if tag == "script" and self.in_json:
            self.schemas.append(json.loads(self.json_text))
            self.in_json = False
    def attributes(self, tag, **match):
        return [a for t, a in self.tags if t == tag and all(a.get(k) == v for k, v in match.items())]

urls = [node.text for node in ET.parse(ROOT / "sitemap.xml").findall('.//{*}loc')]
assert len(urls) == len(set(urls)), "Duplicate sitemap URLs"
pages = {urlsplit(url).path: Page((ROOT / urlsplit(url).path.strip('/') / 'index.html').read_text()) for url in urls}
titles, descriptions = set(), set()
for path, page in pages.items():
    assert page.lang in ("fr", "en", "ar"), path
    assert (path == "/tarifs/" and page.lang == "fr") or path.startswith("/" + page.lang + "/"), path
    assert len(page.attributes("a", **{"data-lang-switch":"ar"})) == 1, path
    expected_languages = {"fr","en","ar","x-default"}
    assert {a["hreflang"] for a in page.attributes("link", rel="alternate")} == expected_languages, path
    pricing_paths = {"fr":"/tarifs/", "en":"/en/pricing/", "ar":"/ar/pricing/"}
    for link in page.attributes("a", **{"data-i18n":"nav.pricing"}):
        assert link['href'] == pricing_paths[page.lang], f"Wrong pricing destination: {path}"
    assert page.h1 == 1, f"{path}: expected one H1, got {page.h1}"
    assert page.title and page.title not in titles, f"Duplicate/missing title: {path}"
    titles.add(page.title)
    meta = page.attributes("meta", name="description")
    assert len(meta) == 1 and meta[0]["content"], f"Missing description: {path}"
    assert meta[0]["content"] not in descriptions, f"Duplicate description: {path}"
    descriptions.add(meta[0]["content"])
    canonical = page.attributes("link", rel="canonical")
    assert len(canonical) == 1 and canonical[0]["href"] == ORIGIN + path, f"Canonical: {path}"
    assert not any('noindex' in a.get('content', '').lower() for a in page.attributes('meta', name='robots'))
    for alternate in page.attributes('link', rel='alternate'):
        target = urlsplit(alternate['href']).path
        if alternate.get('hreflang') == 'x-default' and target == '/': continue
        assert target in pages, f"Missing alternate: {path} -> {target}"
        if alternate['hreflang'] != 'x-default':
            assert pages[target].lang == alternate['hreflang'], f"Wrong hreflang target language: {path} -> {target}"
        assert any(a['href'] == ORIGIN + path for a in pages[target].attributes('link', rel='alternate')), f"Nonreciprocal hreflang: {path}"
    for property in ('og:title', 'og:description', 'og:url', 'og:image'):
        assert len(page.attributes('meta', property=property)) == 1, f"Missing {property}: {path}"
    for tag, attrs in page.tags:
        for key in ('href', 'src', 'poster'):
            value = attrs.get(key)
            if not value or value.startswith(('mailto:', 'tel:', 'data:')): continue
            url = urlsplit(value)
            if url.netloc and url.netloc != 'www.chambre17.com': continue
            target = unquote(url.path) or path
            if target == "/" and not url.fragment: continue
            if target in pages:
                if url.fragment: assert url.fragment in pages[target].ids, f"Broken anchor: {path} -> {value}"
            else:
                file = ROOT / target.lstrip('/')
                assert file.is_file() and file.stat().st_size, f"Missing/empty local resource: {path} -> {value}"
    for schema in page.schemas:
        assert schema.get('@context') == 'https://schema.org', path
        for item in schema.get('@graph', []):
            assert '@type' in item, path
    definitions = [item for schema in page.schemas for item in schema.get('@graph', [])]
    definition_ids = [item['@id'] for item in definitions if '@id' in item]
    assert len(definition_ids) == len(set(definition_ids)), f"Duplicate structured-data entity: {path}"
    services = [item for item in definitions if item['@type'] == 'Service']
    if services:
        assert len(services) == 1 and services[0]['url'] == ORIGIN + path, f"Service URL/entity mismatch: {path}"
        breadcrumbs = [item for item in definitions if item['@type'] == 'BreadcrumbList']
        assert len(breadcrumbs) == 1, f"Duplicate/missing service breadcrumb: {path}"
        assert breadcrumbs[0]['itemListElement'][-1]['item'] == ORIGIN + path, f"Breadcrumb canonical mismatch: {path}"
assert 'Allow: /' in (ROOT / 'robots.txt').read_text()
assert ORIGIN + '/sitemap.xml' in (ROOT / 'robots.txt').read_text()
public = {'/' + str(p.relative_to(ROOT).parent).replace('.', '').strip('/') + '/' for p in ROOT.rglob('index.html')}
public = {'/' if p == '//' else p for p in public}
public.discard("/")  # The neutral entry is a noindex fallback; Vercel negotiates its language.
utility = ROOT / 'market-hours/index.html'
assert utility.exists(), "Missing isolated market-hours dashboard"
assert '<meta name="robots" content="noindex,nofollow">' in utility.read_text()
assert '/market-hours/' not in pages, "Private utility must stay outside the sitemap"
public.discard('/market-hours/')
assert public == set(pages), f"Public pages missing from sitemap: {public.symmetric_difference(pages)}"
print(f"PASS: {len(pages)} pages; unique titles/descriptions; one H1 each; canonicals; reciprocal hreflang; JSON-LD; social metadata; links/assets; sitemap and robots.")
