// Thin loader: the PDF engine (pdf-lib, ~400 KB) is only downloaded when a file is actually
// compressed, so opening the tool page stays light.
export type { CompressMode, CompressOptions, CompressResult } from './pdfCompressImpl';
import type { CompressOptions, CompressResult } from './pdfCompressImpl';

export async function compressPdf(input: ArrayBuffer, options: CompressOptions): Promise<CompressResult> {
  const { compressPdf: run } = await import('./pdfCompressImpl');
  return run(input, options);
}
