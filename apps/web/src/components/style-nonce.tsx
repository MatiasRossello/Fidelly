"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __webpack_nonce__?: string;
  }
}

/**
 * Hands the request's CSP nonce to the libraries that inject <style> tags at runtime (Radix's
 * scroll lock reads it through get-nonce), so dialogs keep working under the strict CSP without
 * 'unsafe-inline' (CLAUDE.md §6.6). The first nonce stays: the page keeps the CSP of the document
 * it loaded with, while a client navigation or router.refresh() renders with a newer one.
 */
export function StyleNonce({ nonce }: { readonly nonce: string | undefined }) {
  useEffect(() => {
    if (nonce && window.__webpack_nonce__ === undefined) window.__webpack_nonce__ = nonce;
  }, [nonce]);
  return null;
}
