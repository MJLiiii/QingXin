/* 玻璃的浓淡，一处调。tint = 背景被染色盖住多少（0 透明，1 实色），blur = 磨砂 px，
   optics 追加在组件自带光学参数之上：refraction 放大边缘的弯折，dispersion 让边缘带一点色散，
   saturation 让透出来的底色更鲜。只调到「看得出是液态玻璃、上面的字仍然读得清」为止。 */
import type { GlassOptics } from '@/components/liquid-glass/glass-layer'

const OPTICS: GlassOptics = { refraction: 1.6, dispersion: 0.18, saturation: 1.7 }

/** 页眉胶囊与手机底部标签栏。 */
export const HEADER = { tint: 0.42, blur: 2, optics: OPTICS }
/** 悬浮在内容卡片上的控件：分段标签、分页、搜索、阅读工具栏。 */
export const FLOAT = { tint: 0.5, blur: 2.5, optics: OPTICS }
/** 首页「今日一诗」大卡：底下是流光背景，最透。 */
export const HERO = { tint: 0.34, blur: 3, optics: OPTICS }
/** 单独的玻璃按钮（品牌、夜读）：只有 tint 可调。 */
export const BUTTON_TINT = 0.42
