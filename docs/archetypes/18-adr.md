# Arquetipo 18: Architecture Decision Record (ADR)

- **Propósito:** Documentar de forma concisa y trazable las decisiones arquitectónicas relevantes, sus alternativas y consecuencias.
- **Cuándo utilizarlo:** Al elegir librerías, descartar funcionalidades, definir políticas de seguridad/retención o cambiar arquitectura.
- **Estructura:** `docs/adrs/README.md` (o archivos numerados `docs/adrs/ADR-NNN-titulo.md` enlazados desde el índice).
- **Convenciones de nombres:** `ADR-NNN` con estado (`Propuesta`, `Aceptada`, `Reemplazada`).
- **Responsabilidades:** Registrar contexto, decisión concreta, alternativas evaluadas y consecuencias reales.
- **Dependencias permitidas:** Solo referencias a archivos y evidencia real del repositorio.
- **Restricciones:** Nunca documentar funcionalidades no implementadas como si estuvieran activas.
- **Ejemplo funcional:** `docs/adrs/README.md` (ADR-001 a ADR-006).
- **Estrategia de pruebas:** Revisión durante PR verificando coherencia con el código implementado.
- **Criterios de aceptación:** Claro, breve, accionable y alineado 100% con el estado real del código.
- **Antipatrones:** Informes teóricos extensos sin decisiones concretas de implementación.
