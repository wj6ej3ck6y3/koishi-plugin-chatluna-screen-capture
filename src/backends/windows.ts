import { Backend, bounds, encodeArgs, run, Screen } from './common'

// 啟用高 DPI 感知，否則解析度會被系統縮放值影響
const LIST_SCRIPT = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -Name Dpi -Namespace CL -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'
try { [void][CL.Dpi]::SetProcessDpiAwarenessContext([IntPtr](-4)) } catch { [void][CL.Dpi]::SetProcessDPIAware() }
Add-Type -AssemblyName System.Windows.Forms
$list = [System.Windows.Forms.Screen]::AllScreens | ForEach-Object {
  @{ id = $_.DeviceName; x = $_.Bounds.X; y = $_.Bounds.Y; width = $_.Bounds.Width; height = $_.Bounds.Height; primary = $_.Primary }
}
[Console]::Out.Write((ConvertTo-Json -Compress -InputObject @($list)))
`

export const windows: Backend = {
  async list() {
    const output = await run('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-EncodedCommand',
      Buffer.from(LIST_SCRIPT, 'utf16le').toString('base64'),
    ])
    return JSON.parse(output.toString('utf8')) as Screen[]
  },

  capture(screens, options, ffmpeg) {
    const area = bounds(screens)
    return run(ffmpeg, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'gdigrab',
      '-framerate', '30',
      '-draw_mouse', '0',
      '-offset_x', String(area.x),
      '-offset_y', String(area.y),
      '-video_size', `${area.width}x${area.height}`,
      '-i', 'desktop',
      ...encodeArgs(options),
    ])
  },
}
