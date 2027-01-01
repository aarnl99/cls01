#!/usr/bin/env python3
"""Builds the buyer guides and city shuttle pages.

Run from the repo root:  python3 tools/guide-pages/build.py
Edit pages.py to change the words. Shared look comes from tools/event-pages.
Rule: only put facts on these pages that CLS can prove or that link to a public source.
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.dont_write_bytecode = True


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


ev = load("event_build", os.path.join(ROOT, "tools", "event-pages", "build.py"))
PAGES = load("guide_pages", os.path.join(HERE, "pages.py")).PAGES
e, SITE = ev.e, ev.SITE

CSS = """<style>
  .g-wrap { max-width: 800px; margin: 0 auto; }
  .page-hero h1 { max-width: 860px; }
  .page-hero p { max-width: 680px; }
  .g-answer { background: var(--white); border: 1px solid var(--gray-light); border-left: 4px solid var(--red); border-radius: 14px; padding: 26px 28px; margin-bottom: 56px; }
  .g-answer strong { display: block; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--red); margin-bottom: 8px; }
  .g-answer p { font-size: 17px; line-height: 1.7; color: var(--black); }
  .g-body h2 { font-size: clamp(25px, 3vw, 34px); margin: 52px 0 14px; }
  .g-body h3 { font-size: 18px; font-weight: 700; letter-spacing: -0.01em; margin: 26px 0 6px; }
  .g-body p, .g-body li { font-size: 16px; line-height: 1.75; color: var(--charcoal); }
  .g-body p { margin-bottom: 14px; }
  .g-body ul, .g-body ol { padding-left: 22px; margin-bottom: 16px; }
  .g-body li { margin-bottom: 8px; }
  .g-body a { color: var(--red); font-weight: 600; }
  .g-table { overflow-x: auto; margin: 20px 0 24px; border: 1px solid var(--gray-light); border-radius: 14px; background: var(--white); }
  .g-table table { width: 100%; border-collapse: collapse; min-width: 560px; }
  .g-table th, .g-table td { text-align: left; vertical-align: top; font-size: 15px; line-height: 1.55; padding: 14px 18px; border-bottom: 1px solid var(--gray-light); }
  .g-table th { font-size: 13px; font-weight: 700; background: var(--gray-bg); }
  .g-table tr:last-child td { border-bottom: none; }
  .g-date { font-size: 13px; color: var(--gray-mid); margin-top: 20px; }
  .g-more { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .g-more a { background: var(--gray-bg); border: 1px solid var(--gray-light); border-radius: 16px; padding: 22px; text-decoration: none; color: var(--black); font-weight: 700; line-height: 1.35; }
  .g-more a:hover { border-color: var(--red); }
  .g-more span { display: block; font-size: 14px; font-weight: 400; color: var(--gray-mid); margin-top: 6px; line-height: 1.5; }
  @media (max-width: 640px) {
    .g-table table { min-width: 0; }
    .g-table thead { display: none; }
    .g-table tr { display: block; padding: 14px 18px; border-bottom: 1px solid var(--gray-light); }
    .g-table tr:last-child { border-bottom: none; }
    .g-table td { display: block; padding: 0; border: none; }
    .g-table td:first-child { font-weight: 700; margin-bottom: 4px; }
    .g-table td + td::before { content: attr(data-l) ": "; font-weight: 600; color: var(--black); }
    .g-table td + td { margin-top: 4px; }
  }
  @media (max-width: 760px) { .g-more { grid-template-columns: 1fr; } .page-hero { padding: 52px 20px 56px; } }
</style>
"""


def table(rows):
    h, *body = rows
    th = "".join(f"<th>{c}</th>" for c in h)
    trs = "".join("<tr>" + "".join(f'<td data-l="{e(l)}">{c}</td>' for l, c in zip(h, r)) + "</tr>" for r in body)
    return f'<div class="g-table"><table><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>'


def block(b):
    kind, val = b
    if kind == "table":
        return table(val)
    if kind in ("ul", "ol"):
        return f"<{kind}>" + "".join(f"<li>{x}</li>" for x in val) + f"</{kind}>"
    return f"<{kind}>{val}</{kind}>"


def page(p):
    path = "/" + p["slug"]
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": "Corporate Shuttle", "item": SITE + "/corporate-shuttle"},
        {"@type": "ListItem", "position": 3, "name": p["crumb"], "item": SITE + path}]}
    if p.get("city"):
        main = {"@context": "https://schema.org", "@type": "Service", "name": p["h1"], "serviceType": "Employee shuttle service",
                "description": p["meta"], "provider": ev.LOCAL_BUSINESS,
                "areaServed": {"@type": "City", "name": p["city"] + ", CA"}, "url": SITE + path}
    else:
        main = {"@context": "https://schema.org", "@type": "Article", "headline": p["h1"], "description": p["meta"],
                "datePublished": "2027-01-01", "dateModified": "2027-01-01", "mainEntityOfPage": SITE + path,
                "author": ev.LOCAL_BUSINESS, "publisher": ev.LOCAL_BUSINESS}
    faq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p["faqs"]]}
    others = [o for o in PAGES if o["slug"] != p["slug"]]
    others.sort(key=lambda o: bool(o.get("city")))
    more = "".join(f'<a href="/{o["slug"]}">{e(o["card"])}<span>{e(o["card_sub"])}</span></a>' for o in others)
    body = f"""
<section class="page-hero">
  <div class="page-hero-inner">
    <div class="breadcrumb"><a href="/">Home</a><span>›</span><a href="/corporate-shuttle">Corporate Shuttle</a><span>›</span>{e(p['crumb'])}</div>
    <div class="page-hero-tag">{e(p['tag'])}</div>
    <h1>{e(p['h1'])}</h1>
    <p>{e(p['lead'])}</p>
    <div class="hero-cta-row"><a href="/corporate-quote" class="btn-red-lg">Get a Shuttle Quote</a><a href="tel:6504608778" class="btn-ghost-light">Call 650.460.8778</a></div>
  </div>
</section>
<section class="section">
  <div class="section-inner g-wrap g-body">
    <div class="g-answer"><strong>Short answer</strong><p>{p['answer']}</p></div>
    {chr(10).join(block(b) for b in p['body'])}
    <p class="g-date">Last updated January 1, 2027</p>
  </div>
</section>
{ev.faq_html(p['faqs']).replace('Things planners ask us.', 'Questions we hear a lot.')}
<section class="section">
  <div class="section-inner">
    <div class="section-label">Keep Reading</div>
    <h2>More on Bay Area shuttles.</h2>
    <div class="g-more" style="margin-top:28px;">{more}</div>
  </div>
</section>
<div class="cta-strip"><div class="cta-strip-inner"><div><h2>Want a plan for your office?</h2><p>Send us your address, headcount and shift times. We reply with a plan and a price, usually within 1 hour.</p></div><a href="/corporate-quote" class="btn-white-solid">Get a Shuttle Quote</a></div></div>
"""
    nav = ev.nav("/corporate-quote").replace(' class="active"', '').replace('<a href="/corporate-shuttle.html">Corporate</a></li>', '<a href="/corporate-shuttle.html" class="active">Corporate</a></li>')
    top = ev.head(p["title"], p["meta"], path, [crumbs, main, faq]).replace("img-events.jpg", "img-corporate.jpg").replace("</head>", CSS + "</head>")
    return top + nav + body + ev.footer()


for p in PAGES:
    with open(os.path.join(ROOT, p["slug"] + ".html"), "w", encoding="utf-8") as f:
        f.write(page(p))
    print("built", p["slug"])
