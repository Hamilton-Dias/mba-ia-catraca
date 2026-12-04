// Tarefas em segundo plano registradas pelas features (ex.: entrega de respostas do gateway).
export const backgroundJobs = [];

export function startBackgroundJobs(ctx) {
  const stops = backgroundJobs.map((job) => job.start(ctx));
  return () => stops.forEach((stop) => stop && stop());
}
