import type {} from 'koishi-plugin-chatluna'
import { Context, Schema } from 'koishi'
import * as tool from './tool'

export const name = 'chatluna-screen-capture'
export const inject = ['chatluna']

export interface Config {
  maxLongSide: number
  jpegQuality: number
  privacyNotice: string
}

export const Config: Schema<Config> = Schema.object({
  maxLongSide: Schema.natural()
    .default(1920)
    .description('回傳圖片的長邊上限（像素），超過就等比縮小；0 表示不縮小。'),
  jpegQuality: Schema.number()
    .min(1)
    .max(100)
    .step(1)
    .role('slider')
    .default(85)
    .description('JPEG 壓縮品質，越高越清晰、體積越大。'),
  privacyNotice: Schema.string()
    .role('textarea', { rows: [3, 8] })
    .default(
      '隱私提示：此截圖可能包含私人資訊。不得洩漏、轉述或引用畫面中的私人訊息、帳號、密碼、驗證碼、金鑰或其他個人資料。',
    )
    .description('附在每次截圖結果後、給模型看的隱私提示。'),
})

export function apply(ctx: Context, config: Config) {
  tool.apply(ctx, config)
}
