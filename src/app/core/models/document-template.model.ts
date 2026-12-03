export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  defaultTitle: string;
  content: string;
}

export const DOCUMENT_TEMPLATES: readonly DocumentTemplate[] = [
  {
    id: 'empty',
    name: 'Documento vacío',
    description: 'Lienzo limpio para redactar o pegar Markdown.',
    defaultTitle: 'Sin título',
    content: '',
  },
  {
    id: 'technical-doc',
    name: 'Documento técnico',
    description: 'Estructura general con resumen, tabla, checklist, código y diagrama.',
    defaultTitle: 'Documento técnico',
    content: `# Documento técnico

> [!NOTE]
> Resumen del propósito, alcance y contexto técnico del documento.

## Resumen

- **Ámbito:** Arquitectura y diseño
- **Estado:** Borrador activo

## Matriz de elementos

| Componente | Responsabilidad | Estado |
| --- | --- | --- |
| \`parser.ts\` | Interpretación y mapeo de líneas | Listo |
| \`workspace.ts\` | Coordinación de editor y vista previa | En progreso |

## Lista de verificación

- [ ] Revisar estructura y encabezados
- [ ] Validar ejemplos de código y tablas
- [ ] Confirmar exportación limpia

## Ejemplo de código

\`\`\`typescript
export function normalizeTitle(raw: string): string {
  return raw.trim().slice(0, 120);
}
\`\`\`

## Diagrama de flujo

\`\`\`mermaid
flowchart LR
  Input[Markdown] --> Parser[Motor local]
  Parser --> Preview[Vista previa]
\`\`\`
`,
  },
  {
    id: 'technical-checklist',
    name: 'Checklist técnico',
    description: 'Lista de verificación estructurada para revisiones o entregas.',
    defaultTitle: 'Checklist técnico',
    content: `# Checklist técnico

## Verificación previa

- [ ] Build de producción sin errores
- [ ] Pruebas automatizadas en verde
- [ ] Revisión de seguridad y dependencias completada
- [ ] Validación en vista escritorio y móvil

## Validación posterior

- [ ] Comprobar funcionamiento offline
- [ ] Confirmar ausencia de errores en consola
- [ ] Documentar cambios relevantes
`,
  },
  {
    id: 'technical-notes',
    name: 'Notas técnicas',
    description: 'Formato ligero para especificaciones, hallazgos y fragmentos.',
    defaultTitle: 'Notas técnicas',
    content: `# Notas técnicas

## Contexto

Describe el problema analizado y las restricciones relevantes.

## Observaciones

1. Primera observación relevante.
2. Segunda observación con referencia técnica.

## Fragmento de referencia

\`\`\`bash
npm run verify
\`\`\`

## Próximos pasos

- [ ] Validar hipótesis con prueba reproducible
- [ ] Documentar decisión final
`,
  },
];
