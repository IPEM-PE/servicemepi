/** Identifica o setor Jurídico sem depender de caixa ou acentuação. */
export function isLegalDepartment(name: string | null | undefined) {
  return (name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase() === "JURIDICO";
}
