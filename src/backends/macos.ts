import { execFile } from 'node:child_process'
import { Backend, bounds, encodeArgs, run, Screen } from './common'

// NSScreen 原點在左下角，這裡換算成左上角座標
const LIST_SCRIPT = `
ObjC.import('AppKit')
const screens = $.NSScreen.screens
const mainHeight = screens.objectAtIndex(0).frame.size.height
const list = []
for (let i = 0; i < screens.count; i++) {
  const screen = screens.objectAtIndex(i)
  const f = screen.frame
  const scale = screen.backingScaleFactor
  list.push({
    id: String(i + 1),
    x: f.origin.x,
    y: mainHeight - f.origin.y - f.size.height,
    width: Math.round(f.size.width * scale),
    height: Math.round(f.size.height * scale),
    primary: i === 0,
    scale: scale,
    frame: { x: f.origin.x, y: mainHeight - f.origin.y - f.size.height, width: f.size.width, height: f.size.height },
  })
}
JSON.stringify(list)
`

/** 查出各屏幕在 avfoundation 中的裝置編號；列舉指令固定以失敗結束，清單在 stderr */
function screenDevices(ffmpeg: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    execFile(
      ffmpeg,
      ['-hide_banner', '-f', 'avfoundation', '-list_devices', 'true', '-i', ''],
      { timeout: 20_000 },
      (error, _stdout, stderr) => {
        const devices: string[] = []
        for (const m of String(stderr).matchAll(/\[(\d+)\] Capture screen (\d+)/g)) {
          devices[Number(m[2])] = m[1]
        }
        if (devices.length) return resolve(devices)
        reject(new Error(`FFmpeg 找不到可截取的屏幕：${error?.message ?? ''}`))
      },
    )
  })
}

export const macos: Backend = {
  async list() {
    const output = await run('osascript', ['-l', 'JavaScript', '-e', LIST_SCRIPT])
    return JSON.parse(output.toString('utf8')) as Screen[]
  },

  async capture(screens, options, ffmpeg) {
    const devices = await screenDevices(ffmpeg)
    const frames = screens.map((s) => s.frame!)
    const area = bounds(frames)
    const density = Math.max(...screens.map((s) => s.scale ?? 1))
    const px = (n: number) => Math.round(n * density)

    const inputs: string[] = []
    const chains = [
      `color=c=black:s=${px(area.width)}x${px(area.height)},format=rgb24[c0]`,
    ]
    screens.forEach((screen, i) => {
      const device = devices[Number(screen.id) - 1]
      if (device === undefined) {
        throw new Error(`FFmpeg 找不到屏幕 ${screen.index} 對應的裝置。`)
      }
      inputs.push(
        '-f', 'avfoundation',
        '-capture_cursor', '0',
        '-framerate', '30',
        '-i', `${device}:none`,
      )
      const frame = frames[i]
      chains.push(
        `[${i}:v]scale=${px(frame.width)}:${px(frame.height)}[s${i}]`,
        `[c${i}][s${i}]overlay=${px(frame.x - area.x)}:${px(frame.y - area.y)}:format=rgb[c${i + 1}]`,
      )
    })

    return run(ffmpeg, [
      '-hide_banner', '-loglevel', 'error',
      ...inputs,
      ...encodeArgs(options, chains, `[c${screens.length}]`),
    ])
  },
}
