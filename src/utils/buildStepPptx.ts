import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import { PathwayProject } from '../types/pathway';
import { renderPathwayFrame } from './canvasRenderer';
import { preloadSvgLayerImages, RecordedClip } from './recordStepVideo';

export interface PptxBuildOptions {
  theme: 'light' | 'dark';
  includeHeader: boolean;
  autoPlayLoop: boolean;
}

function blobToCleanBase64(blob: Blob, mimeOverride: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('No se pudo codificar el clip de video en base64.'));
        return;
      }
      const rawBase64 = result.slice(commaIdx + 1);
      resolve(`${mimeOverride};base64,${rawBase64}`);
    };
    reader.onerror = () => reject(new Error('Error leyendo el archivo de video.'));
    reader.readAsDataURL(blob);
  });
}

function computeFittedSlideBox(
  canvasWidth: number,
  canvasHeight: number,
  includeHeader: boolean
): { x: number; y: number; w: number; h: number } {
  const slideW = 13.333;
  const slideH = 7.5;
  const padX = 0.32;
  const topY = includeHeader ? 0.72 : 0.2;
  const bottomPad = 0.22;

  const availW = slideW - padX * 2;
  const availH = slideH - topY - bottomPad;
  const aspect = canvasWidth / Math.max(1, canvasHeight);

  let w = availW;
  let h = w / aspect;
  if (h > availH) {
    h = availH;
    w = h * aspect;
  }
  const x = (slideW - w) / 2;
  const y = topY + (availH - h) / 2;
  return {
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    w: Number(w.toFixed(3)),
    h: Number(h.toFixed(3)),
  };
}

/**
 * Builds standard PowerPoint PresentationML <p:timing> XML to auto-play & loop a video shape on slide entry.
 */
function buildAutoPlayTimingXml(spid: string): string {
  return (
    `<p:timing>` +
    `<p:tnLst>` +
    `<p:par>` +
    `<p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot">` +
    `<p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek">` +
    `<p:cTn id="2" dur="indefinite" nodeType="mainSeq">` +
    `<p:childTnLst>` +
    `<p:par>` +
    `<p:cTn id="3" fill="hold">` +
    `<p:stCondLst><p:cond delay="0"/></p:stCondLst>` +
    `<p:childTnLst>` +
    `<p:par>` +
    `<p:cTn id="4" fill="hold">` +
    `<p:stCondLst><p:cond delay="0"/></p:stCondLst>` +
    `<p:childTnLst>` +
    `<p:par>` +
    `<p:cTn id="5" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect">` +
    `<p:stCondLst><p:cond delay="0"/></p:stCondLst>` +
    `<p:childTnLst>` +
    `<p:cmd type="call" cmd="playFrom(0.0)">` +
    `<p:cBhvr>` +
    `<p:cTn id="6" dur="1" fill="hold"/>` +
    `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>` +
    `</p:cBhvr>` +
    `</p:cmd>` +
    `</p:childTnLst>` +
    `</p:cTn>` +
    `</p:par>` +
    `</p:childTnLst>` +
    `</p:cTn>` +
    `</p:par>` +
    `</p:childTnLst>` +
    `</p:cTn>` +
    `</p:par>` +
    `</p:childTnLst>` +
    `</p:cTn>` +
    `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>` +
    `<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>` +
    `</p:seq>` +
    `<p:video>` +
    `<p:cMediaNode mute="1">` +
    `<p:cTn id="7" repeatCount="indefinite" fill="hold" display="0">` +
    `<p:stCondLst><p:cond delay="indefinite"/></p:stCondLst>` +
    `<p:endCondLst><p:cond evt="onStopAudio" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:endCondLst>` +
    `</p:cTn>` +
    `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>` +
    `</p:cMediaNode>` +
    `</p:video>` +
    `</p:childTnLst>` +
    `</p:cTn>` +
    `</p:par>` +
    `</p:tnLst>` +
    `</p:timing>`
  );
}

/**
 * Post-processes the generated .pptx archive to enable automatic playback + looping
 * on every slide containing an embedded video clip.
 */
async function injectAutoPlayIntoPptx(pptxBlob: Blob): Promise<Blob> {
  const zip = await JSZip.loadAsync(pptxBlob);
  const slidePaths = Object.keys(zip.files).filter((p) =>
    /^ppt\/slides\/slide\d+\.xml$/.test(p)
  );

  await Promise.all(
    slidePaths.map(async (path) => {
      const file = zip.file(path);
      if (!file) return;
      const xml = await file.async('string');
      if (!xml.includes('<a:videoFile') || xml.includes('<p:timing')) return;

      // Locate the <p:cNvPr id="N" ...> inside the <p:pic> containing <a:videoFile
      const picMatch = xml.match(/<p:pic>[\s\S]*?<a:videoFile[\s\S]*?<\/p:pic>/);
      if (!picMatch) return;
      const idMatch = picMatch[0].match(/<p:cNvPr\s+id="(\d+)"/);
      if (!idMatch) return;

      const spid = idMatch[1];
      const updated = xml.replace('</p:sld>', `${buildAutoPlayTimingXml(spid)}</p:sld>`);
      zip.file(path, updated);
    })
  );

  return zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

function addAcademicSlideHeader(
  slide: PptxGenJS.Slide,
  projectName: string,
  stepLabel: string,
  isDark: boolean
) {
  slide.addText(projectName, {
    x: 0.36,
    y: 0.16,
    w: 10.4,
    h: 0.42,
    fontSize: 16,
    bold: true,
    fontFace: 'Arial',
    color: isDark ? 'F1F5F9' : '0F172A',
    valign: 'middle',
  });
  slide.addText(stepLabel, {
    x: 10.9,
    y: 0.19,
    w: 2.05,
    h: 0.34,
    fontSize: 11,
    bold: true,
    fontFace: 'Arial',
    color: isDark ? 'BFDBFE' : '1E3A8A',
    fill: { color: isDark ? '1E293B' : 'EFF6FF' },
    line: { color: isDark ? '334155' : 'BFDBFE', width: 0.8 },
    align: 'center',
    valign: 'middle',
  });
}

/**
 * Generates a ready-to-present `.pptx` deck with 1 slide per recorded step video clip.
 */
export async function buildVideoStepPptx(
  project: PathwayProject,
  clips: RecordedClip[],
  opts: PptxBuildOptions
): Promise<{ blob: Blob; fileName: string }> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = project.name;
  pptx.author = 'SVGlab';
  pptx.subject = project.description;

  const isDark = opts.theme === 'dark';
  const slideBgHex = (
    isDark ? '#0f172a' : project.canvasBg || '#ffffff'
  ).replace('#', '').toUpperCase();
  const box = computeFittedSlideBox(
    project.canvasWidth,
    project.canvasHeight,
    opts.includeHeader
  );

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const slide = pptx.addSlide();
    slide.background = { color: slideBgHex };

    if (opts.includeHeader) {
      const stepTxt = clip.step
        ? `Paso ${clip.step} de ${clips.length}`
        : `Diapositiva ${i + 1} de ${clips.length}`;
      const headerTitle = clip.step ? project.name : clip.title.replace(/^Slide \d+:\s*/, '');
      addAcademicSlideHeader(slide, headerTitle, stepTxt, isDark);
    }

    const mediaMime = clip.extension === 'mp4' ? 'video/mp4' : 'video/webm';
    const dataUri = await blobToCleanBase64(clip.blob, mediaMime);

    slide.addMedia({
      type: 'video',
      data: dataUri,
      extn: clip.extension,
      cover: clip.posterDataUrl,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      objectName: `SVGlab Paso ${clip.step || i + 1}`,
    });
  }

  const rawBlob = (await pptx.write({ outputType: 'blob' })) as Blob;
  const finalBlob = opts.autoPlayLoop
    ? await injectAutoPlayIntoPptx(rawBlob)
    : rawBlob;

  const safeBase = (project.id || 'via-biologica')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();

  return {
    blob: finalBlob,
    fileName: `${safeBase}_animado_por_pasos.pptx`,
  };
}

/**
 * Generates an instant high-res `.pptx` deck (1 slide per step, crisp PNG snapshots)
 * with zero recording wait — ideal for PowerPoint Morph/Fade transitions.
 */
export async function buildInstantStepImagePptx(
  project: PathwayProject,
  maxStep: number,
  opts: {
    theme: 'light' | 'dark';
    futureVisibility: 'dimmed' | 'hidden';
    includeHeader: boolean;
    globalSpeed: number;
  }
): Promise<{ blob: Blob; fileName: string }> {
  const svgImages = await preloadSvgLayerImages(project);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = project.name;
  pptx.author = 'SVGlab';

  const isDark = opts.theme === 'dark';
  const slideBgHex = (
    isDark ? '#0f172a' : project.canvasBg || '#ffffff'
  ).replace('#', '').toUpperCase();
  const box = computeFittedSlideBox(
    project.canvasWidth,
    project.canvasHeight,
    opts.includeHeader
  );

  const targetW = 1920;
  const scale = targetW / project.canvasWidth;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(targetW);
  canvas.height = Math.round(project.canvasHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar Canvas 2D.');

  for (let s = 1; s <= maxStep; s++) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    renderPathwayFrame(ctx, project, {
      theme: opts.theme,
      mode: 'step',
      activeStep: s,
      futureVisibility: opts.futureVisibility,
      timeSec: 1.5,
      globalSpeed: opts.globalSpeed,
      svgLayerImages: svgImages,
    });
    const pngData = canvas.toDataURL('image/png');

    const slide = pptx.addSlide();
    slide.background = { color: slideBgHex };
    if (opts.includeHeader) {
      addAcademicSlideHeader(slide, project.name, `Paso ${s} de ${maxStep}`, isDark);
    }
    slide.addImage({
      data: pngData,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
    });
  }

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  const safeBase = (project.id || 'via-biologica')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();

  return {
    blob,
    fileName: `${safeBase}_diapositivas_pasos.pptx`,
  };
}

/**
 * Generates an instant high-res `.pptx` deck with 1 slide per project slide in the multi-slide strip.
 */
export async function buildInstantMultiSlidePptx(
  slides: PathwayProject[],
  opts: {
    theme: 'light' | 'dark';
    includeHeader: boolean;
    globalSpeed: number;
  }
): Promise<{ blob: Blob; fileName: string }> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = slides[0]?.name || 'Presentación SVGlab';
  pptx.author = 'SVGlab';

  const isDark = opts.theme === 'dark';

  for (let i = 0; i < slides.length; i++) {
    const sl = slides[i];
    const svgImages = await preloadSvgLayerImages(sl);
    const slideBgHex = (
      isDark ? '#0f172a' : sl.canvasBg || '#ffffff'
    )
      .replace('#', '')
      .toUpperCase();
    const box = computeFittedSlideBox(
      sl.canvasWidth,
      sl.canvasHeight,
      opts.includeHeader
    );

    const targetW = 1920;
    const scale = targetW / sl.canvasWidth;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(targetW);
    canvas.height = Math.round(sl.canvasHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    renderPathwayFrame(ctx, sl, {
      theme: opts.theme,
      mode: 'continuous',
      activeStep: 1,
      futureVisibility: 'dimmed',
      timeSec: 1.4,
      globalSpeed: opts.globalSpeed,
      svgLayerImages: svgImages,
    });
    const pngData = canvas.toDataURL('image/png');

    const slide = pptx.addSlide();
    slide.background = { color: slideBgHex };
    if (opts.includeHeader) {
      addAcademicSlideHeader(
        slide,
        sl.name,
        `Slide ${i + 1} de ${slides.length}`,
        isDark
      );
    }
    slide.addImage({
      data: pngData,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
    });
  }

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  const safeBase = (slides[0]?.id || 'presentacion')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();

  return {
    blob,
    fileName: `${safeBase}_${slides.length}_slides.pptx`,
  };
}
