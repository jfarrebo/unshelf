// Producció: l'API i el front-end se serveixen des del mateix servidor (Nginx envia /api a Laravel).
// Amb un camí relatiu funciona amb qualsevol adreça o IP, sense tornar a compilar.
export const environment = {
  production: true,
  apiUrl: '/api',
};
