/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Table Data Extraction                       */
/* ------------------------------------------------------------------ */

export function extractTableData(selector: string): unknown {
  const tableEl = document.querySelector(selector);
  if (!tableEl) return { error: `Table selector ${selector} not found.` };

  // Helper to extract text from a row
  const extractRow = (row: Element) => {
    return Array.from(row.querySelectorAll('td, th')).map(cell => (cell.textContent || '').trim());
  };

  // Check if it's an actual <table>
  if (tableEl.tagName.toLowerCase() === 'table') {
    const rows = Array.from(tableEl.querySelectorAll('tr'));
    return rows.map(extractRow);
  }

  // Handle CSS Grid / flex tabular data based on role="row" / role="cell" / role="gridcell"
  const rowEls = Array.from(tableEl.querySelectorAll('[role="row"]'));
  if (rowEls.length > 0) {
    return rowEls.map(row => {
      const cells = Array.from(row.querySelectorAll('[role="cell"], [role="gridcell"], [role="columnheader"], [role="rowheader"]'));
      return cells.map(cell => (cell.textContent || '').trim());
    });
  }

  // Fallback: try to extract text line by line or div children
  return { error: 'Element is not a recognized table structure (no <table> or role="row").' };
}
