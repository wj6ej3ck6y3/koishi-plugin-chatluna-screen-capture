import { createCanvas, loadImage } from '@napi-rs/canvas'
import { Monitor } from 'node-screenshots'

export interface Screen {
  /** 給模型使用的屏幕編號，主屏為 1 */
  index: number
  x: number
  y: number
  width: number
  height: number
  primary: boolean
  monitor: Monitor
}

export interface CaptureOptions {
  maxLongSide: number
  jpegQuality: number
}

export interface CaptureResult {
  data: Buffer
  width: number
  height: number
}

/** 主屏排第一，其餘依位置由左到右、由上到下編號 */
export function listScreens(): Screen[] {
  return Monitor.all()
    .map((monitor) => ({
      index: 0,
      x: monitor.x(),
      y: monitor.y(),
      width: monitor.width(),
      height: monitor.height(),
      primary: monitor.isPrimary(),
      monitor,
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || a.x - b.x || a.y - b.y)
    .map((screen, i) => ({ ...screen, index: i + 1 }))
}

export function describeScreens(screens: Screen[]) {
  return screens
    .map((s) => `${s.index}=${s.width}×${s.height}${s.primary ? '（主屏）' : ''}`)
    .join('，')
}

/** 截取給定的屏幕，多個屏幕時按桌面座標拼成一張，空白處填黑 */
export async function capture(
  screens: Screen[],
  options: CaptureOptions,
): Promise<CaptureResult> {
  const shots = await Promise.all(
    screens.map(async (screen) => {
      const raw = await screen.monitor.captureImage()
      const image = await loadImage(await raw.toPng())
      return { screen, image }
    }),
  )

  const left = Math.min(...screens.map((s) => s.x))
  const top = Math.min(...screens.map((s) => s.y))
  const right = Math.max(...screens.map((s) => s.x + s.width))
  const bottom = Math.max(...screens.map((s) => s.y + s.height))

  // 部分系統（如 macOS）座標為邏輯像素，擷取的圖片為實體像素
  const density = Math.max(...shots.map((s) => s.image.width / s.screen.width))
  const longSide = Math.max(right - left, bottom - top) * density
  const shrink =
    options.maxLongSide > 0 ? Math.min(1, options.maxLongSide / longSide) : 1
  const scale = density * shrink

  const width = Math.max(1, Math.round((right - left) * scale))
  const height = Math.max(1, Math.round((bottom - top) * scale))
  const canvas = createCanvas(width, height)
  const context = canvas.getContext('2d')
  context.fillStyle = '#000'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'

  for (const { screen, image } of shots) {
    context.drawImage(
      image,
      Math.round((screen.x - left) * scale),
      Math.round((screen.y - top) * scale),
      Math.round(screen.width * scale),
      Math.round(screen.height * scale),
    )
  }

  const data = await canvas.encode('jpeg', options.jpegQuality)
  return { data, width, height }
}
