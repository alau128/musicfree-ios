import rpx from "./rpx";

/** HTML 稿按 390px 宽手机设计，换算成 rpx(750 基准) 以还原原稿比例 */
export default function htmlPx(px: number) {
    return rpx((px * 750) / 390);
}
