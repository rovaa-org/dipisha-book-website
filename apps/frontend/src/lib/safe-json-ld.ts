/**
 * Serializes JSON-LD for inline <script> tags, escaping `<` so content can
 * never break out of the script element.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
