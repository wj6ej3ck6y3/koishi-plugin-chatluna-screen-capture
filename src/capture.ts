import { Backend, CaptureOptions, Screen } from './backends/common'
import { linux } from './backends/linux'
import { macos } from './backends/macos'
import { windows } from './backends/windows'

export type { CaptureOptions, Screen }

export interface CaptureResult {
  data: Buffer
  width: number
  height: number
}

const backends: Partial<Record<NodeJS.Platform, Backend>> = {
  win32: windows,
  darwin: macos,
  linux,
}

function backend() {
  const found = backends[process.platform]
  if (!found) throw new Error(`不支援的作業系統：${process.platform}`)
  return found
}

/** 主屏排第一，其餘依位置由左到右、由上到下編號 */
export async function listScreens(): Promise<Screen[]> {
  const screens = await backend().list()
  return screens
    .sort((a, b) => Number(b.primary) - Number(a.primary) || a.x - b.x || a.y - b.y)
    .map((screen, i) => ({ ...screen, index: i + 1 }))
}

export function describeScreens(screens: Screen[]) {
  return screens
    .map((s) => `${s.index}=${s.width}×${s.height}${s.primary ? '（主屏）' : ''}`)
    .join('，')
}

/** 從 JPEG 的 SOF 區段讀出寬高 */
function jpegSize(data: Buffer) {
  let offset = 2
  while (offset + 9 < data.length && data[offset] === 0xff) {
    const marker = data[offset + 1]
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        width: data.readUInt16BE(offset + 7),
        height: data.readUInt16BE(offset + 5),
      }
    }
    offset += 2 + data.readUInt16BE(offset + 2)
  }
}

function pngSize(data: Buffer) {
  if (data.length < 24 || data.toString('latin1', 12, 16) !== 'IHDR') return
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

/** WebP 有三種子格式，寬高的存放位置各不相同 */
function webpSize(data: Buffer) {
  if (data.length < 30 || data.toString('latin1', 8, 12) !== 'WEBP') return
  const chunk = data.toString('latin1', 12, 16)
  if (chunk === 'VP8 ') {
    return {
      width: data.readUInt16LE(26) & 0x3fff,
      height: data.readUInt16LE(28) & 0x3fff,
    }
  }
  if (chunk === 'VP8L') {
    const bits = data.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8X') {
    return { width: data.readUIntLE(24, 3) + 1, height: data.readUIntLE(27, 3) + 1 }
  }
}

const sizeReaders = { jpeg: jpegSize, png: pngSize, webp: webpSize }

/** 截取給定的屏幕，多個屏幕時按桌面座標拼成一張 */
export async function capture(
  screens: Screen[],
  options: CaptureOptions,
  ffmpeg: string,
): Promise<CaptureResult> {
  const data = await backend().capture(screens, options, ffmpeg)
  const size = sizeReaders[options.imageFormat](data)
  if (!size) throw new Error('系統工具沒有回傳有效的圖片。')
  return { data, ...size }
}
