const CATALOG_PLACEHOLDER = "/* @catalogo-ids */ []";

export function compileMetrics(source, catalog) {
  const [before, after, extra] = source.split(CATALOG_PLACEHOLDER);
  if (after === undefined || extra !== undefined) {
    throw new Error("O módulo de métricas deve ter uma marca de catálogo.");
  }

  const ids = catalog.map(project => project.id);
  if (ids.some(id => typeof id !== "string" || id.length > 180 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) {
    throw new Error("O catálogo contém um identificador inválido para as métricas.");
  }
  return before + JSON.stringify(ids) + after;
}
