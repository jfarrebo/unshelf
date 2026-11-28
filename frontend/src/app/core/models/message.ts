/** Missatge del xat d'una sol·licitud (MessageResource). */
export interface ChatMessage {
  id_message: number;
  body: string;
  /** L'ha enviat l'usuari actual: bombolla a la dreta. */
  is_mine: boolean;
  /** Quan l'ha llegit l'altra persona (per mostrar «Llegit» als missatges propis). */
  read_at: string | null;
  created_at: string;
}
