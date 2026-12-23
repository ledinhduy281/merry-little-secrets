'use client';

import { normalizeVietnamese } from './vietnamese';

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildAvatarFileSlug(name: string): string {
  const norm = normalizeVietnamese(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return norm || 'santa';
}

export function exportCharacterSvgFile(svgElement: SVGSVGElement, participantName: string): void {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '960');
  clone.setAttribute('height', '1120');

  const xml = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `merry-avatar-${buildAvatarFileSlug(participantName)}.svg`);
}

export async function exportCharacterSvgToPng(
  svgElement: SVGSVGElement,
  options: {
    participantName: string;
    includeNameCard?: boolean;
  }
): Promise<void> {
  const { participantName, includeNameCard = true } = options;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '960');
  clone.setAttribute('height', '1120');

  // Remove animation classes from exported snapshot so poses are crisp and centered
  clone.querySelectorAll('[class]').forEach((el) => {
    el.removeAttribute('class');
  });

  const xml = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Unable to render PNG from SVG.'));
      image.src = svgUrl;
    });

    const size = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser does not support Canvas image export.');
    }

    // Warm Ivory card backdrop
    ctx.fillStyle = '#FAF6EF';
    ctx.fillRect(0, 0, size, size);

    // Subtle Champagne Gold outer frame
    ctx.strokeStyle = 'rgba(199, 166, 107, 0.55)';
    ctx.lineWidth = 10;
    ctx.strokeRect(28, 28, size - 56, size - 56);

    // Draw SVG character centered cleanly
    const drawHeight = includeNameCard ? 870 : 960;
    const drawWidth = Math.round((drawHeight * 240) / 280);
    const drawX = Math.round((size - drawWidth) / 2);
    const drawY = includeNameCard ? 54 : Math.round((size - drawHeight) / 2);
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

    if (includeNameCard && participantName.trim()) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9E3545';
      ctx.font = '700 72px "Dancing Script", Georgia, serif';
      ctx.fillText(participantName.trim(), size / 2, 976);

      ctx.fillStyle = '#6B5144';
      ctx.font = '500 24px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText('Merry Little Secrets · Christmas 2026', size / 2, 1020);
    }

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 1)
    );
    if (!pngBlob) {
      throw new Error('Unable to generate PNG file.');
    }

    triggerDownload(pngBlob, `merry-avatar-${buildAvatarFileSlug(participantName)}.png`);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
