<div align="center">

<img src="docs/banner.svg" alt="SVGlab: estudio web de ilustración y animación científica" width="100%">

[![Abrir SVGlab](https://img.shields.io/badge/▶_Abrir_SVGlab-0f1f4d?style=for-the-badge)](https://dotstefano.github.io/SVGlab/)
[![Iconos](https://img.shields.io/badge/+1000_iconos-SVGlab--icons-10b981?style=for-the-badge)](https://github.com/DotStefano/SVGlab-icons)

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub_Pages-222?logo=githubpages&logoColor=white)

[Vistazo](#-vistazo) · [Características](#-características) · [Desarrollo](#-desarrollo-local) · [Publicar](#-publicar-en-github-pages)

</div>

Estudio web académico que funciona en tu navegador para ilustrar y animar **vías metabólicas, cascadas de señalización, receptores y células, estructuras proteicas 3D (`.pdb`), circuitos eléctricos y diagramas SVG importados** en un único lienzo vectorial. La cuenta para guardar en la nube es opcional.

## 👀 Vistazo

![Editor de SVGlab con la plantilla de señalización MAPK / PI3K-AKT](docs/editor.png)

| Glucólisis | Ciclo de Krebs |
| :---: | :---: |
| ![Glucólisis](docs/glucolisis.png) | ![Ciclo de Krebs](docs/krebs.png) |
| **Circuito RLC + LED** | **Cadena respiratoria (SVG importado)** |
| ![Circuito RLC con LED](docs/circuito.png) | ![Cadena respiratoria](docs/respiratoria.png) |

## ✨ Características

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

## 🚀 Desarrollo local

```bash
npm install
npm run dev
```

## 🌐 Publicar en GitHub Pages

El repositorio incluye el workflow automático [.github/workflows/deploy.yml](.github/workflows/deploy.yml) y configuración relativa (`base: './'`) en `vite.config.ts`:

1. Sube el proyecto a un repositorio en GitHub (rama `main`).
2. En **Settings → Pages → Build and deployment → Source**, selecciona **GitHub Actions**.
3. Cada `push` a `main` compilará y publicará automáticamente tu web.

## ☁️ Guardado en la nube (opcional)

Para activar las cuentas, ejecuta [`supabase_schema.sql`](supabase_schema.sql) en tu proyecto de Supabase y define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (en local o como *secrets* del repositorio).

---

<div align="center">

Hecho por [Stefano Simonetti Macaya](https://github.com/DotStefano)

</div>
