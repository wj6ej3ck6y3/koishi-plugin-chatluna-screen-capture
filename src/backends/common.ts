import { execFile } from 'node:child_process'

export interface Screen {
  /** 給模型使用的屏幕編號，主屏為 1 */
  index: number
  /** 系統內的屏幕識別名稱 */
  id: string
  x: number
  y: number
  width: number
  height: number
  primary: boolean
  /** 座標單位與像素不同的系統（macOS、Wayland）用於排版的矩形 */
  frame?: Rect
  /** 像素與排版座標的比例 */
  scale?: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export type ImageFormat = 'jpeg' | 'png' | 'webp'

export interface CaptureOptions {
  imageFormat: ImageFormat
  maxLongSide: number
  jpegQuality: number
}

export interface Backend {
  list(): Promise<Omit<Screen, 'index'>[]>
  /** 回傳指定格式的圖片；多個屏幕時按桌面排列拼成一張 */
  capture(
    screens: Screen[],
    options: CaptureOptions,
    ffmpeg: string,
  ): Promise<Buffer>
}

/**
 * FFmpeg 的輸出參數：縮圖後把單張圖片寫到 stdout。
 * 多輸入拼接時，chains 為濾鏡鏈，label 為拼接結果的標籤。
 */
export function encodeArgs(
  { imageFormat, maxLongSide, jpegQuality }: CaptureOptions,
  chains?: string[],
  label = '',
) {
  // FFmpeg 的 JPEG 品質等級 2 最好、31 最差；webp 直接用 1–100；png 無損
  const level = Math.min(31, Math.max(2, Math.round((100 - jpegQuality) / 5) + 2))
  const { pixel, codec } = {
    jpeg: { pixel: 'yuvj420p', codec: ['-c:v', 'mjpeg', '-q:v', String(level)] },
    png: { pixel: 'rgb24', codec: ['-c:v', 'png'] },
    webp: {
      pixel: 'yuv420p',
      codec: ['-c:v', 'libwebp', '-quality', String(jpegQuality)],
    },
  }[imageFormat]
  const filters = [`format=${pixel}`]
  if (maxLongSide > 0) {
    const max = Math.trunc(maxLongSide)
    filters.unshift(
      `scale=w='min(iw,${max})':h='min(ih,${max})':force_original_aspect_ratio=decrease`,
    )
  }
  const chain = filters.join(',')
  return [
    ...(chains
      ? ['-filter_complex', [...chains, `${label}${chain}[out]`].join(';'), '-map', '[out]']
      : ['-vf', chain]),
    '-frames:v', '1',
    ...codec,
    '-f', 'image2pipe',
    '-',
  ]
}

/** 包住多個矩形的最小矩形 */
export function bounds(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  return {
    x,
    y,
    width: Math.max(...rects.map((r) => r.x + r.width)) - x,
    height: Math.max(...rects.map((r) => r.y + r.height)) - y,
  }
}

/** 執行系統指令並取得 stdout；找不到指令時提示需要安裝的套件 */
export function run(
  command: string,
  args: string[],
  install?: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      {
        encoding: 'buffer',
        timeout: 20_000,
        maxBuffer: 128 * 1024 * 1024,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (!error) return resolve(stdout)
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          return reject(
            new Error(
              `找不到指令 ${command}${install ? `，請先安裝 ${install}` : ''}。`,
            ),
          )
        }
        if (error.killed) return reject(new Error(`指令 ${command} 執行逾時。`))
        const detail = stderr.toString('utf8').trim().slice(0, 500)
        reject(new Error(`指令 ${command} 執行失敗：${detail || error.code}`))
      },
    )
  })
}
