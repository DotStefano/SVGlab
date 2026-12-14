# SVGlab

Estudio web académico 100% cliente (listo para **GitHub Pages**) para ilustrar y animar **vías metabólicas, cascadas de señalización, receptores y células, estructuras proteicas 3D (`.pdb`), circuitos eléctricos y diagramas SVG importados** en un único lienzo vectorial.

## Características

- **Lienzo vectorial unificado con manipulación directa**
  - Herramientas organizadas en menús flotantes (*Texto*, *Líneas y Flechas*, *Formas*, *Galería Bio/Categorías*, *PDB 3D*) y barra inferior de tamaño del lienzo, color, zoom, guías inteligentes, grid y reglas.
  - Manipulación directa en el lienzo: 8 tiradores de redimensionamiento, tirador de rotación, control de redondez de esquinas, volteo en espejo, alineación múltiple y orden de capas (*Arrange*).
  - Personalización completa estilo PowerPoint: sin relleno / sólido / degradado multipunto / imagen / trama, paletas de colores custom, cuentagotas, sombras y bordes continuos o discontinuos con largo de guion y separación configurables.

- **Biología molecular, estructuras 3D y circuitos**
  - Eventos moleculares animados: **fosforilación / desfosforilación (Mono `1P`, Di `2P`, Tri `3P`)**, **metilación / desmetilación**, **ubiquitinación**, **acetilación** y **dimerización / disociación (`A + B`)**.
  - Sistema dirigido **Emisor → Vector → Receptor** con trayectorias (*directo*, *arco*, *onda*, *ráfaga*) e interacciones (*acoplar*, *activar*, *inhibir*, *absorber*, *rebote catalítico*).
  - **Importador `.pdb` 3D**: carga archivos `.pdb` locales o códigos de RCSB PDB, rota la proteína en 3D (*Cinta/Ribbon*, *Superficie*, *Esqueleto*) e insértala como vector limpio en el lienzo.
  - **Galería extensible con categorías propias**: formas geométricas, receptores (RTK, GPCR 7-TM, canal iónico, TNFR, citoquina, IgG), células y organelos, circuitos eléctricos (RLC + LED + interruptor) y capacidad de crear categorías nuevas y guardar formas propias (`.svg`, `.png`, `.jpg`, `.webp` o nodos del lienzo).
  - **SVG importados animables**: sube o pega cualquier `.svg` y anima sus trazos internos junto a los elementos nativos.

- **Presentaciones multi-slide, Énfasis/Zoom y exportación**
  - Crea múltiples diapositivas y aplica **Énfasis / Zoom** a zonas específicas de tu diagrama.
  - Exporta como **SVG animado autónomo**, **video HD (`.mp4` / `.webm`)** o directamente en **PowerPoint (`.pptx`)** automatizado (1 diapositiva por paso o por slide, con reproducción automática en bucle al avanzar con el presentador).

## Desarrollo local

```bash
npm install
npm run dev
```

## Publicar en GitHub Pages

El repositorio incluye el workflow automático [.github/workflows/deploy.yml](.github/workflows/deploy.yml) y configuración relativa (`base: './'`) en `vite.config.ts`:

1. Sube el proyecto a un repositorio en GitHub (rama `main`).
2. En **Settings → Pages → Build and deployment → Source**, selecciona **GitHub Actions**.
3. Cada `push` a `main` compilará y publicará automáticamente tu web.
