// Fora do horário de atendimento não faz sentido ficar checando a cada
// poucos segundos — reduz para 1x por hora. Ajuste os horários abaixo
// conforme o expediente real da equipe de TI.
const BUSINESS_DAYS = [1, 2, 3, 4, 5]; // 0 = domingo ... 6 = sábado
const BUSINESS_START_MINUTES = 7 * 60 + 30; // 07:30
const BUSINESS_END_MINUTES = 14 * 60 + 30; // 14:30

export const BUSINESS_HOURS_POLL_MS = 8_000; // a cada 8s dentro do expediente
export const OFF_HOURS_POLL_MS = 60 * 60 * 1000; // a cada 1h fora do expediente

// Aba em segundo plano: continua consultando para o título da aba se atualizar
// sozinho (estilo Gmail), mas devagar — o usuário está em outra aba. De
// qualquer forma o navegador estrangula timers de aba oculta para ~1x/min
// depois de alguns minutos.
export const BACKGROUND_POLL_MS = 60_000; // a cada 1min com a aba oculta

export function isBusinessHours(date: Date = new Date()): boolean {
  const minutesNow = date.getHours() * 60 + date.getMinutes();
  return (
    BUSINESS_DAYS.includes(date.getDay()) &&
    minutesNow >= BUSINESS_START_MINUTES &&
    minutesNow < BUSINESS_END_MINUTES
  );
}

/**
 * Intervalo de polling em ms, calculado no horário local do navegador de
 * quem está usando o sistema (assume-se que a equipe de TI está no mesmo
 * fuso horário do órgão).
 */
export function getPollIntervalMs(date: Date = new Date()): number {
  return isBusinessHours(date) ? BUSINESS_HOURS_POLL_MS : OFF_HOURS_POLL_MS;
}
