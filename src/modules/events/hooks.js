// Pontos de extensão de F02 consumidos por features posteriores.

/**
 * Verificações extras antes de salvar uma edição, executadas DENTRO da transação com o evento travado.
 * Cada hook: async (client, event, values) => string | null (mensagem de erro → 422).
 * F03 registra a checagem de lotação × vagas ocupadas (R03); F06, o bloqueio de evento cancelado.
 */
export const beforeEventUpdate = [];

/** Verificações antes de publicar: async (client, event) => string | null. */
export const beforeEventPublish = [];
