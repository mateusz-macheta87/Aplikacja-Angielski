import { HOUSE_CATALOG, getHouseItemById } from '../data/mathHouseCatalog';
import { HOUSE_STAGE_ART_MAP, STORYBOOK_ART } from '../data/storybookArt';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a high-res 1200x900 watercolor postcard of the selected unified Domek Iskierki painting.
 * Zero pasted stickers — renders the single cohesive full-bleed storybook scene inside a warm frame.
 */
export async function renderHousePostcard(opts: {
  stageId: string;
  ownedCount: number;
}): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const stageMeta = getHouseItemById(opts.stageId);
  const isEvening = Boolean(stageMeta?.isEveningScene);
  const art = HOUSE_STAGE_ART_MAP[opts.stageId] || { src: STORYBOOK_ART.houseStage0 };

  // Warm parchment or twilight storybook border
  ctx.fillStyle = isEvening ? '#231D34' : '#FFF8EC';
  ctx.fillRect(0, 0, 1200, 900);

  ctx.strokeStyle = isEvening ? '#7E6B98' : '#E8CCA2';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, 26, 26, 1148, 848, 42);
  ctx.stroke();

  // Unified 4:3 painting frame (880x660 centered horizontally — exact 4:3 aspect ratio with zero crop!)
  const stageW = 880;
  const stageH = 660;
  const stageX = (1200 - stageW) / 2;
  const stageY = 48;

  ctx.save();
  drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 32);
  ctx.clip();

  const sceneImg = await loadImage(art.src);
  if (sceneImg) {
    ctx.drawImage(sceneImg, stageX, stageY, stageW, stageH);
  } else {
    ctx.fillStyle = '#F7E7CE';
    ctx.fillRect(stageX, stageY, stageW, stageH);
  }
  ctx.restore();

  ctx.strokeStyle = isEvening ? '#7E6B98' : '#E8CCA2';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 32);
  ctx.stroke();

  // Caption
  ctx.fillStyle = isEvening ? '#FFF5E2' : '#3E2F2B';
  ctx.font = '700 40px Fredoka, Nunito, ui-rounded, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    stageMeta ? `Domek Iskierki · ${stageMeta.namePl}` : 'Domek Iskierki',
    600,
    782,
    1080
  );

  ctx.fillStyle = isEvening ? '#D7C7E3' : '#8A7465';
  ctx.font = '600 22px Nunito, ui-rounded, sans-serif';
  ctx.fillText(
    `Mnożenie z Iskierką · Odblokowane etapy: ${opts.ownedCount} z ${HOUSE_CATALOG.length}`,
    600,
    832
  );

  return canvas.toDataURL('image/png');
}
