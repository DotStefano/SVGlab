# Contribuir a SVGlab

¡Gracias por tu interés en contribuir a **SVGlab**, el estudio científico open-source de ilustración y animación vectorial!

## 1. Aportar nuevos iconos SVG científicos (`SVGlab-icons`)

La forma más rápida de aportar nuevos recursos gráficos (receptores, células, equipos de laboratorio, moléculas, microorganismos, circuitos) es mediante el repositorio de iconos enlazado:

- Repositorio: **[DotStefano/SVGlab-icons](https://github.com/DotStefano/SVGlab-icons)**
- Organiza tus archivos `.svg` en carpetas por categoría:
  ```text
  Receptores/EGFR.svg
  Celulas/Macrofago.svg
  Laboratorio/Microscopio.svg
  ```
- **Buenas prácticas para SVGs**:
  - Incluye siempre un atributo `viewBox` válido.
  - Evita scripts incrustados o imágenes raster pesadas dentro del `.svg`.
  - Usa trazos y rellenos limpios para que los usuarios puedan recolorar la paleta y animar partes individuales en SVGlab.

## 2. Aportar plantillas comunitarias de rutas o diagramas

Puedes compartir figuras completas listas para editar guardando tu proyecto desde SVGlab como `.json` y subiéndolo a la carpeta `Templates/` del repositorio `SVGlab-icons`:

```text
Templates/Apoptosis_Intrinseca.json
Templates/CRISPR_Cas9.json
```

SVGlab detecta automáticamente todos los `.json` dentro de `Templates/` y los muestra en el selector de plantillas.

## 3. Contribuir con código a SVGlab

```bash
# 1. Instala dependencias
npm install

# 2. Arranca el entorno de desarrollo
npm run dev

# 3. Ejecuta las pruebas unitarias y verifica la compilación antes de abrir un PR
npm test
npm run build
```

## Licencia

Al contribuir aceptas que tus aportes al código de SVGlab se distribuyan bajo la **Licencia MIT** (consulta [LICENSE](./LICENSE)).
