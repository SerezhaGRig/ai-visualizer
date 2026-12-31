/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  LLM Format Utilities                        */
/* ------------------------------------------------------------------ */

interface DomElementPayload {
  tag?: string;
  role?: string;
  text?: string;
  selector?: string;
  agent_id?: string;
  agent_action?: string;
  category?: string;
  parameters?: Record<string, string>;
  id?: string;
}

/**
 * Formats a list of observed DOM elements and registered actions
 * into a compact, token-dense Markdown text format for LLM consumption.
 */
export function formatDomForLlm(elements: unknown[]): string {
  if (!elements || elements.length === 0) {
    return 'No interactive elements found on the page.';
  }

  const lines: string[] = [];

  for (const item of elements) {
    if (typeof item !== 'object' || item === null) continue;
    const el = item as DomElementPayload;

    if (el.tag === 'action' || el.agent_action) {
      const cat = el.category ? ` (${el.category})` : '';
      lines.push(`- [action="${el.agent_action}"]${cat}: "${el.text || ''}"`);
      continue;
    }

    const selector = el.selector || (el.id ? `[id="${el.id}"]` : '');
    const tagPart = el.role ? `<${el.tag || 'el'} role="${el.role}">` : `<${el.tag || 'el'}>`;
    const cleanText = (el.text || '').replace(/\s+/g, ' ').trim();
    const textPart = cleanText ? ` "${cleanText}"` : '';
    const agentIdPart = el.agent_id ? ` (agent-id: ${el.agent_id})` : '';

    lines.push(`- ${selector} ${tagPart}${textPart}${agentIdPart}`.trim());
  }

  return lines.join('\n');
}
