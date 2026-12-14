# Paleta de colores

Estado actual del portafolio y propuesta de paleta unificada (1 primario + 1 acento + neutros).
Los contrastes se calcularon con la fórmula de WCAG 2.2. El mínimo AA es **4,5:1** para texto normal y **3:1** para texto grande (≥ 24 px, o ≥ 19 px en negrita) y componentes de interfaz.

---

## 1. Paleta actual

### Primario: Teal (preset Lara de PrimeNG, `src/app/app.module.ts`)

| Tono | Hex | Uso actual |
|---|---|---|
| 50 | `#f0fdfa` | Fondos muy suaves |
| 100 | `#ccfbf1` | Resaltados |
| 200 | `#99f6e4` | |
| 300 | `#5eead4` | |
| 400 | `#2dd4bf` | Primario en modo oscuro |
| 500 | `#14b8a6` | **Primario en modo claro** (botones, enlaces, foco, chips) |
| 600 | `#0d9488` | Hover |
| 700 | `#0f766e` | Activo |
| 800 | `#115e59` | |
| 900 | `#134e4a` | |
| 950 | `#042f2e` | |

### Superficies y texto (Lara)

| | Modo claro (Slate) | Modo oscuro (Zinc) |
|---|---|---|
| Superficie / tarjetas | `#ffffff`, `#f8fafc`, `#f1f5f9` | `#18181b`, `#27272a`, `#3f3f46` |
| Bordes | `#e2e8f0` | `#3f3f46` |
| Texto principal | `#334155` | `#ffffff` |
| Texto secundario | `#64748b` | `#a1a1aa` |

### Fondo de la página (`src/styles.scss`)

- **Claro:** degradado a 46° de `rgba(153, 41, 190, 0.08)` (morado) a `#f0faf3` (menta) y `rgba(39, 210, 245, 0.12)` (cian).
- **Oscuro:** degradado a 89° de `#202639` (azul marino) a `#3f4c77` (azul pizarra).

### Acentos del sitio clásico (clases de PrimeFlex en el home)

| Color | Hex | Dónde |
|---|---|---|
| Cian | `#06b6d4` (`bg-cyan-500`) | Secciones alternas |
| Índigo claro | `#c7d2fe` (`bg-indigo-200`) | Secciones alternas |
| Naranja | `#f97316` (`text-orange-500`) | Bloque de código del hero |
| Amarillo | `#ca8a04` (`text-yellow-600`) | Bloque de código del hero |
| Azul | `#3b82f6` | Botón "subir" (`navbar.component.scss`) |
| Gris / amarillo / azul | `bg-gray-500`, `bg-yellow-500`, `bg-blue-400` | Usos puntuales |

### Otros

- **Imagen al compartir** (`og-image.jpg`): degradado de `#0e766d` a `#124f4a`, títulos en blanco y `#a1f7ea`.
- **Tipografía:** Sono (Google Fonts), monoespaciada.

### Problemas detectados

1. **Demasiados colores sin relación:** teal (PrimeNG), morado y cian (fondo), índigo y cian (secciones), azul (botón "subir"), naranja y amarillo (hero).
2. **Contraste insuficiente en el primario:** el texto blanco sobre `teal-500` (botones) da **2,49:1** y el enlace `teal-500` sobre blanco también, por debajo del 4,5:1 de AA. `teal-600` da 3,74:1, que sigue sin llegar.
3. **Naranja como texto:** `#f97316` sobre blanco da 2,8:1.
4. **Neutros distintos por modo:** Slate (azulado) en claro y Zinc (gris puro) en oscuro, mientras el fondo oscuro es azul marino. Mezcla tonos fríos y neutros.

---

## 2. Propuesta: 1 primario + 1 acento + neutros

Mantiene la identidad actual (el teal ya está en el preset, en la imagen al compartir y en los chips) y corrige el contraste.

### Primario: Teal

Rol: acciones principales (botones, enlaces, foco, estado activo), marca.

| Token | Modo claro | Modo oscuro |
|---|---|---|
| `primary.color` (botón, enlace) | `teal-700` `#0f766e` | `teal-400` `#2dd4bf` |
| `primary.hoverColor` | `teal-800` `#115e59` | `teal-300` `#5eead4` |
| `primary.activeColor` | `teal-900` `#134e4a` | `teal-200` `#99f6e4` |
| `primary.contrastColor` (texto sobre el botón) | `#ffffff` | `slate-900` `#0f172a` |
| Fondo suave (chips, resaltados) | `teal-50` `#f0fdfa` | `teal-950` `#042f2e` |

| Combinación | Contraste | AA |
|---|---|---|
| Blanco sobre `#0f766e` (botón claro) | 5,47:1 | ✅ |
| `#0f766e` sobre blanco (enlace claro) | 5,47:1 | ✅ |
| `#0f172a` sobre `#2dd4bf` (botón oscuro) | 9,59:1 | ✅ |
| `#2dd4bf` sobre `#0f172a` (enlace oscuro) | 9,59:1 | ✅ |

### Acento: Naranja

Rol: llamar la atención con moderación (CTA secundaria, badge "nuevo", resaltado en el hero, botón de tema). Nunca para errores: esos usan el rojo semántico de PrimeNG.

| Token | Modo claro | Modo oscuro |
|---|---|---|
| Acento (texto, iconos, bordes) | `orange-700` `#c2410c` | `orange-400` `#fb923c` |
| Acento de relleno (fondo) | `orange-500` `#f97316` con texto `orange-950` `#431407` | `orange-400` `#fb923c` con texto `slate-900` |
| Fondo suave | `orange-50` `#fff7ed` | `orange-950` `#431407` |

| Combinación | Contraste | AA |
|---|---|---|
| `#c2410c` sobre blanco | 5,18:1 | ✅ |
| `#431407` sobre `#f97316` | 5,58:1 | ✅ |
| `#fb923c` sobre `#0f172a` | 7,89:1 | ✅ |

Por qué naranja: es el complementario del teal, ya aparece en el hero y en el botón de tema, y da calidez sin competir con el primario.

### Neutros: Slate (en ambos modos)

Un solo neutro azulado, coherente con el teal y con un modo oscuro azul marino.

| Rol | Modo claro | Modo oscuro |
|---|---|---|
| Fondo de la página | `slate-50` `#f8fafc` | `slate-950` `#020617` |
| Superficie / tarjetas | `#ffffff` | `slate-900` `#0f172a` |
| Superficie elevada / hover | `slate-100` `#f1f5f9` | `slate-800` `#1e293b` |
| Bordes | `slate-200` `#e2e8f0` | `slate-700` `#334155` |
| Texto principal | `slate-700` `#334155` (10,35:1) | `slate-50` `#f8fafc` (17,06:1) |
| Texto secundario | `slate-600` `#475569` (7,58:1) | `slate-400` `#94a3b8` (6,96:1) |
| Texto deshabilitado / placeholder | `slate-500` `#64748b` (4,76:1) | `slate-500` `#64748b` |

Nota: `slate-500` sobre `slate-100` da 4,34:1. Para texto secundario sobre superficies elevadas usar `slate-600`.

### Colores semánticos

Se mantienen los de PrimeNG (verde éxito, ámbar aviso, rojo error, azul info), solo para estados y mensajes. No se usan como decoración.

### Fondo de la página

- **Claro:** `slate-50` liso, o un degradado sutil de `slate-50` a `teal-50`.
- **Oscuro:** `slate-950` liso, o un degradado sutil de `slate-950` a `slate-900`.

Se retiran el morado, el cian, el índigo y el azul `#3b82f6`.

---

## 3. Cómo se aplicaría

1. **Preset de PrimeNG** (`app.module.ts`): definir `primary` en teal, `colorScheme.light/dark.primary` con los tonos de la tabla, y `surface` en Slate para ambos modos.
2. **Variables CSS propias** para el acento: `--app-accent`, `--app-accent-fill`, `--app-accent-soft`, con valores por modo bajo `.dark-mode`.
3. **Sitio clásico:** sustituir `bg-cyan-500`, `bg-indigo-200`, `bg-yellow-500`, `bg-blue-400`, `bg-gray-500` y `#3b82f6` por superficies Slate y, donde haga falta destacar, el fondo suave del primario o del acento.
4. **`styles.scss`:** reemplazar los degradados del `body` por los fondos propuestos.
5. **Imagen al compartir:** ya usa teal; se puede mantener.
6. **Verificación:** Lighthouse (accesibilidad) en claro y oscuro, y revisión visual del chat y del sitio clásico.
