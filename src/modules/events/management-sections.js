// Ponto de extensão da página de gestão (/organizer/events/:id). F05, F06 e F07 registram seções aqui.
// Uma seção: { id, order, render({ event, user, flash, pool }) => Promise<html> | html }
const sections = [];

export function registerManagementSection(section) {
  if (!sections.some((s) => s.id === section.id)) sections.push(section);
  sections.sort((a, b) => a.order - b.order);
}

export const managementSections = () => sections;
