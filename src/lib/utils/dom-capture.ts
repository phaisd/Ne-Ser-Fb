/**
 * Thai & Pali-safe DOM-to-Canvas capture helper.
 *
 * Uses `modern-screenshot` (native browser SVG <foreignObject> rendering with embedded
 * webfonts) as the primary engine so complex Thai/Pali scripts (e.g. Phinthu U+0E3A
 * in "ธมฺมานนฺโท", "ธมฺมธโร", stacked vowels, and Thai word spacing) render identically
 * to the live browser DOM. Falls back to `html2canvas-pro` only if foreignObject capture
 * fails unexpectedly.
 */

export interface DomCaptureOptions {
  scale?: number;
  backgroundColor?: string;
  width?: number;
  height?: number;
  /** Optional CSS selector for elements to exclude from capture (e.g. '.screen-only-header') */
  excludeSelector?: string;
}

const LEAF_TEXT_TAGS = new Set(['DIV', 'SPAN', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'STRONG', 'EM', 'SMALL', 'LABEL', 'TD', 'TH']);

/**
 * Determines whether a cloned node is a leaf text container whose computed pixel height
 * should be relaxed so minor sub-pixel wrapping inside SVG <foreignObject> never causes
 * adjacent lines to overlap.
 */
export function shouldRelaxClonedTextHeight(node: Node): boolean {
  if (node.nodeType !== 1) return false;
  const el = node as HTMLElement;
  if (!LEAF_TEXT_TAGS.has(el.tagName)) return false;
  if (el.childElementCount > 0) return false;
  if (!el.textContent || el.textContent.trim().length === 0) return false;
  return true;
}

/**
 * Waits for browser web fonts (e.g. Google Fonts Sarabun) to finish loading before capture.
 */
async function waitForFontsReady(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // Ignore environments without FontFaceSet support
  }
}

/**
 * Captures a DOM element into a high-resolution HTMLCanvasElement while preserving
 * native Thai/Pali glyph shaping (HarfBuzz / CoreText / DirectWrite).
 */
export async function captureElementToCanvas(
  element: HTMLElement,
  options: DomCaptureOptions = {}
): Promise<HTMLCanvasElement> {
  const {
    scale = 2,
    backgroundColor = '#ffffff',
    width,
    height,
    excludeSelector,
  } = options;

  await waitForFontsReady();

  try {
    const { domToCanvas } = await import('modern-screenshot');

    const canvas = await domToCanvas(element, {
      scale,
      backgroundColor,
      width: width ?? element.offsetWidth,
      height: height ?? element.offsetHeight,
      features: {
        copyScrollbar: false,
        fixSvgXmlDecode: true,
        removeControlCharacter: false,
      },
      font: {
        preferredFormat: 'woff2',
      },
      filter: excludeSelector
        ? (node: Node) => {
            if (node.nodeType === 1) {
              const el = node as Element;
              if (typeof el.matches === 'function' && el.matches(excludeSelector)) {
                return false;
              }
            }
            return true;
          }
        : undefined,
      onCloneEachNode: (cloned: Node) => {
        if (shouldRelaxClonedTextHeight(cloned)) {
          const el = cloned as HTMLElement;
          el.style.removeProperty('height');
          el.style.removeProperty('block-size');
        }
      },
    });

    if (canvas && canvas.width > 0 && canvas.height > 0) {
      return canvas;
    }
  } catch (err) {
    console.warn('modern-screenshot capture failed, falling back to html2canvas-pro:', err);
  }

  // Fallback to html2canvas-pro
  const html2canvas = (await import('html2canvas-pro')).default;
  return html2canvas(element, {
    scale,
    useCORS: true,
    logging: false,
    backgroundColor,
    windowWidth: width ?? element.scrollWidth,
    windowHeight: height ?? element.scrollHeight,
  });
}
