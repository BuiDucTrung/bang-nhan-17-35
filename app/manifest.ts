import type { MetadataRoute } from "next";

// Cho phép "Thêm vào Màn hình chính" và mở như một ứng dụng, không có thanh địa chỉ
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "rolexnomistake",
    short_name: "rolexnomistake",
    description: "Luyện bảng nhân 17 và 35 và xem minh hoạ các loại cược roulette.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f2",
    theme_color: "#0f5a3c",
    lang: "vi",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
