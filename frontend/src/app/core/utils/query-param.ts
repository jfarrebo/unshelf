/**
 * Transformació per als inputs que reben paràmetres de la URL (withComponentInputBinding).
 *
 * Quan un paràmetre no és a la URL, el router posa l'input a `undefined` i no fa servir el valor per
 * defecte. Si després es fa `.trim()` (p. ex. la cerca), l'error atura el render a mitges.
 * Ús: `readonly q = input('', { transform: queryParam });`
 */
export function queryParam(value: string | null | undefined): string {
  return value ?? '';
}
