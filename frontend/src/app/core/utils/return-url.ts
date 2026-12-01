/** Pàgines d'accés: no té sentit tornar-hi després d'iniciar la sessió o registrar-se. */
const ACCESS_PAGES = ['/acces', '/inici-sessio', '/registre'];

/**
 * Pàgina on cal tornar després d'iniciar la sessió o registrar-se (?returnUrl=…).
 *
 * Només s'accepten camins interns de l'aplicació («/llibres/…»): ni adreces externes («https://…»,
 * «//…»), ni les mateixes pàgines d'accés (es tornaria en bucle). Si no és vàlid, a l'inici.
 */
export function safeReturnUrl(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return '/';
  }
  return ACCESS_PAGES.some((page) => value === page || value.startsWith(page + '?')) ? '/' : value;
}

/** Paràmetres per als enllaços entre pàgines d'accés: el returnUrl es manté si n'hi ha. */
export function returnUrlParams(value: string | null | undefined): Record<string, string> {
  const url = safeReturnUrl(value);
  return url === '/' ? {} : { returnUrl: url };
}
