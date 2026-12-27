import { tool } from '@langchain/core/tools'
import type { RunnableConfig } from '@langchain/core/runnables'
import type { Context, Session } from 'koishi'
import { z } from 'zod'
import { capture, describeScreens, listScreens, Screen } from './capture'
import type { Config } from './index'

const TOOL_NAME = 'screen_capture'
const BASE_DESC =
  '截取本機屏幕畫面供你查看（圖片只有你看得到，不會發送到聊天室）。需要知道屏幕上正在顯示什麼時，須以函數調用方式使用。'
const SCREEN_DESC = '屏幕編號（如 "1"、"2"），或 "all" 表示跨屏截取全部屏幕'

// StructuredTool 泛型遞迴較深，用 cast 避免類型推導爆炸
const toolFactory = tool as unknown as (
  fn: (input: any, config?: RunnableConfig) => Promise<unknown>,
  opts: { name: string; description: string; schema: unknown },
) => any

function toolDescription(screens: string) {
  return screens ? `${BASE_DESC}目前屏幕：${screens}。` : BASE_DESC
}

function createScreenCaptureTool(
  ctx: Context,
  config: Config,
  screensSummary: string,
  refresh: (screens: Screen[]) => void,
) {
  return toolFactory(
    async (input: { screen: string }, runnableConfig?: RunnableConfig) => {
      const session: Session | undefined = (runnableConfig?.configurable as any)
        ?.session
      const target = String(input.screen ?? '').trim().toLowerCase()

      try {
        const screens = await listScreens()
        refresh(screens)
        if (!screens.length) return '沒有偵測到任何屏幕。'

        const selected =
          target === 'all'
            ? screens
            : screens.filter((s) => String(s.index) === target)
        if (!selected.length) {
          return `屏幕編號 "${target}" 無效。可用：${describeScreens(screens)}，或 "all"。`
        }

        // 由任一提供 ffmpeg 服務的插件給出執行檔路徑
        const ffmpeg: string = (ctx as any).ffmpeg.executable
        const result = await capture(selected, config, ffmpeg)
        ctx.logger.info(
          `截取屏幕 ${target}（${result.width}×${result.height}），` +
            `觸發者 ${session ? `${session.platform}:${session.userId}` : '未知'}`,
        )

        const summary =
          `已截取${target === 'all' ? '全部屏幕' : `屏幕 ${target}`}` +
          `（圖片 ${result.width}×${result.height}）。可用屏幕：${describeScreens(screens)}。`
        return [
          { type: 'text', text: `${summary}\n${config.privacyNotice}` },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/${config.imageFormat};base64,${result.data.toString('base64')}`,
            },
          },
        ]
      } catch (error) {
        ctx.logger.warn(error)
        return `截圖失敗：${error instanceof Error ? error.message : String(error)}`
      }
    },
    {
      name: TOOL_NAME,
      description: toolDescription(screensSummary),
      schema: z.object({
        screen: z.coerce.string().describe(SCREEN_DESC),
      }),
    },
  )
}

export function apply(ctx: Context, config: Config) {
  let summary = ''
  let active = false
  let unregister: (() => void) | undefined

  // 重新註冊會清除 ChatLuna 的工具快取，讓說明中的屏幕清單更新
  const register = () => {
    unregister?.()
    unregister = ctx.chatluna.platform.registerTool(TOOL_NAME, {
      description: BASE_DESC,
      selector: () => true,
      createTool: () => createScreenCaptureTool(ctx, config, summary, refresh),
      meta: {
        source: 'extension',
        group: 'screen-capture',
        tags: ['screenshot'],
        defaultAvailability: {
          enabled: true,
          main: true,
          chatluna: true,
          characterScope: 'all',
        },
      },
    })
  }

  const refresh = (screens: Screen[]) => {
    const next = describeScreens(screens)
    if (!active || next === summary) return
    summary = next
    register()
  }

  ctx.effect(() => {
    active = true
    register()
    listScreens()
      .then(refresh)
      .catch((error) => ctx.logger.warn(error))
    return () => {
      active = false
      unregister?.()
    }
  })
}
