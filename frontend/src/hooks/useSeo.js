import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { site } from '../config/site.js';
import { absoluteUrl, pageTitle } from '../utils/seo.js';

/* Captured once, when this module first loads — i.e. index.html's own
   values. Every page restores to these when it unmounts, so a page that
   sets no metadata never inherits the previous page's. */
const INITIAL_TITLE = typeof document !== 'undefined' ? document.title : '';

/**
 * Sets the document title and head metadata for the current page.
 *
 * Call it at the TOP of a page component, before any early return, so it
 * covers the loading, empty and loaded states alike:
 *
 *   useSeo({ title: 'Your cart', noindex: true });
 *
 * Why imperative rather than React 19's hoisted <title>/<meta>: index.html
 * already contains a <title> and a description for crawlers that do not
 * run JavaScript. React would add a SECOND title, and browsers use the
 * first one — the stale static one. Updating the existing tags in place
 * avoids duplicates entirely.
 *
 * @param {object}  opts
 * @param {string}  [opts.title]        page title; "| Sillage" is appended
 * @param {string}  [opts.description]  meta description (~155 chars)
 * @param {string}  [opts.path]         canonical path; defaults to the current pathname
 * @param {string}  [opts.image]        share image URL or path
 * @param {string}  [opts.type]         og:type — 'website' | 'product' | 'article'
 * @param {boolean} [opts.noindex]      keep this page out of search results
 * @param {object|object[]} [opts.jsonLd] structured data
 */
export function useSeo({
  title, description, path, image, type = 'website', noindex = false, jsonLd = null,
} = {}) {
  const { pathname } = useLocation();
  const canonicalPath = path ?? pathname;

  // Serialised so the effect re-runs on content changes, not on every new object.
  const ld = jsonLd ? JSON.stringify(jsonLd) : null;

  useEffect(() => {
    const fullTitle = pageTitle(title);
    const desc = description || site.defaultDescription;
    const url = absoluteUrl(canonicalPath);
    const img = absoluteUrl(image) || absoluteUrl(site.defaultOgImage);

    const undo = [];

    /** Creates or updates one head tag; records how to put it back. */
    const set = (tagName, keyAttr, key, valueAttr, value) => {
      let el = document.head.querySelector(`${tagName}[${keyAttr}="${key}"]`);
      const existed = Boolean(el);
      const original = existed ? el.getAttribute(valueAttr) : null;

      if (value == null) {                 // this page wants the tag absent
        if (existed) {
          el.remove();
          undo.push(() => document.head.appendChild(el));
        }
        return;
      }
      if (!existed) {
        el = document.createElement(tagName);
        el.setAttribute(keyAttr, key);
        document.head.appendChild(el);
      }
      el.setAttribute(valueAttr, value);
      undo.push(existed ? () => el.setAttribute(valueAttr, original) : () => el.remove());
    };

    document.title = fullTitle;

    set('meta', 'name', 'description', 'content', desc);
    // "noindex, follow": drop the page from results but still follow its links.
    set('meta', 'name', 'robots', 'content', noindex ? 'noindex, follow' : null);
    // A canonical on a noindex page sends mixed signals, so it is omitted there.
    set('link', 'rel', 'canonical', 'href', noindex ? null : url);

    set('meta', 'property', 'og:title', 'content', fullTitle);
    set('meta', 'property', 'og:description', 'content', desc);
    set('meta', 'property', 'og:type', 'content', type);
    set('meta', 'property', 'og:url', 'content', url);
    set('meta', 'property', 'og:image', 'content', img);
    set('meta', 'name', 'twitter:card', 'content', 'summary_large_image');
    set('meta', 'name', 'twitter:title', 'content', fullTitle);
    set('meta', 'name', 'twitter:description', 'content', desc);

    let script = null;
    if (ld) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo', 'page');
      // "<" escaped so the JSON can never close the script element when
      // the DOM is serialised (e.g. by a pre-rendering crawler).
      script.text = ld.replace(/</g, '\\u003c');
      document.head.appendChild(script);
    }

    return () => {
      document.title = INITIAL_TITLE;
      for (let i = undo.length - 1; i >= 0; i -= 1) undo[i]();
      script?.remove();
    };
  }, [title, description, canonicalPath, image, type, noindex, ld]);
}
