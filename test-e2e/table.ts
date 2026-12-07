import type { Locator } from '@playwright/test';
import { expect } from '@playwright/test';

/**
 * Get the body rows of a table, without the header rows.
 * @param table - The table locator.
 */
export function getTableRows(table: Locator) {
  return table.getByRole('row').filter({ has: table.page().getByRole('cell') });
}

/**
 * Get a cell of a table body, by its row index and its column header.
 * The table must have a single header row, and no cell spanning multiple
 * columns before the requested column.
 * @param table - The table locator.
 * @param row - The index of the row in the table body. Negative indices count from the end.
 * @param column - The accessible name of the column header.
 */
export async function getTableCell(
  table: Locator,
  row: number,
  column: string,
) {
  const columnHeader = table.getByRole('columnheader', {
    name: column,
    exact: true,
  });
  await expect(columnHeader).toBeVisible();
  // The column index is the number of header cells before this one.
  const columnIndex = await columnHeader
    .locator('xpath=preceding-sibling::*')
    .count();
  return getTableRows(table).nth(row).getByRole('cell').nth(columnIndex);
}
