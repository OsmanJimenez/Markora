# Arquetipo 04: Application Service

- **Propósito:** Encapsular una capacidad transversal del navegador o aplicación con estado mínimo y API enfocada.
- **Cuándo utilizarlo:** Gestión de tema (`ThemeService`), actualizaciones PWA (`PwaUpdateService`), renderizado (`MarkdownRenderService`).
- **Estructura:** `src/app/core/<area>/<name>.service.ts`.
- **Convenciones de nombres:** `<Name>Service` con `@Injectable({ providedIn: 'root' })`.
- **Responsabilidades:** Adaptar APIs del navegador (`matchMedia`, `localStorage`, `SwUpdate`) con degradación segura.
- **Dependencias permitidas:** APIs estándar del navegador, `@angular/core`, `@angular/service-worker`, librerías locales del stack.
- **Restricciones:** Nunca realizar peticiones HTTP externas ni guardar contenido documental en `localStorage`.
- **Ejemplo funcional:** `src/app/core/state/theme.service.ts`.
- **Estrategia de pruebas:** Pruebas unitarias en Vitest + verificación E2E.
- **Criterios de aceptación:** Tolerante a ausencia de APIs (`typeof window !== 'undefined'`), limpia listeners en `DestroyRef`.
- **Antipatrones:** Servicios "god object" que mezclan persistencia, UI y exportación.
