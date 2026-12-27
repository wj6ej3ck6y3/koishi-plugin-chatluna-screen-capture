import { Backend, bounds, encodeArgs, run } from './common'

function assertX11() {
  if (process.env.WAYLAND_DISPLAY) {
    throw new Error('不支援 Wayland 桌面，請改用 X11 工作階段。')
  }
  if (!process.env.DISPLAY) {
    throw new Error('找不到圖形桌面（缺少 DISPLAY 環境變數）。')
  }
}

export const linux: Backend = {
  async list() {
    assertX11()
    const output = await run('xrandr', ['--query'], 'xrandr')
    const pattern = /^(\S+) connected (primary )?(\d+)x(\d+)\+(\d+)\+(\d+)/gm
    return [...output.toString('utf8').matchAll(pattern)].map((m) => ({
      id: m[1],
      primary: !!m[2],
      width: Number(m[3]),
      height: Number(m[4]),
      x: Number(m[5]),
      y: Number(m[6]),
    }))
  },

  capture(screens, options, ffmpeg) {
    assertX11()
    const area = bounds(screens)
    return run(ffmpeg, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'x11grab',
      '-framerate', '30',
      '-draw_mouse', '0',
      '-video_size', `${area.width}x${area.height}`,
      '-i', `${process.env.DISPLAY}+${area.x},${area.y}`,
      ...encodeArgs(options),
    ])
  },
}
