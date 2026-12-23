// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";

/** 節點底下所有文字接起來,用來判斷表頭是不是空的 @param {any} node */
function textOf(node) {
  if (node.type === "text") return node.value;
  if (!Array.isArray(node.children)) return "";
  return node.children.map(textOf).join("");
}

/**
 * markdown 表格的兩件加工:
 * 1. 外面包一層 <div class="table-scroll">,讓窄螢幕可以橫向捲動
 *    (隱私權政策條文有不少多欄表格)。
 * 2. 拿掉空的 <thead> —— 原稿有幾張「無表頭的兩欄資料表」寫成 `| | |`,
 *    GFM 還是會生出一列空的 th,留著會在表格頂端多一條灰帶。
 * 手寫走訪,不額外裝 unist-util-visit。
 */
function rehypeWrapTables() {
  /** @param {any} node */
  const walk = (node) => {
    if (!Array.isArray(node.children)) return;
    node.children = node.children.map((/** @type {any} */ child) => {
      walk(child);
      if (child.type !== "element" || child.tagName !== "table") return child;

      const table = {
        ...child,
        children: child.children.filter(
          (/** @type {any} */ section) =>
            !(
              section.type === "element" &&
              section.tagName === "thead" &&
              textOf(section).trim() === ""
            ),
        ),
      };

      return {
        type: "element",
        tagName: "div",
        properties: { className: ["table-scroll"] },
        children: [table],
      };
    });
  };
  return walk;
}

/** 內文的「U-start」不要從連字號斷行(同 src/utils/text.ts) */
function rehypeKeepWords() {
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === "text")
      node.value = node.value.replaceAll("U-start", "U-\u2060start");
    node.children?.forEach(walk);
  };
  return walk;
}

// https://astro.build/config
export default defineConfig({
  site: "https://dongyu.company",
  // /f/ 是 SilverSole App 加好友連結的落地頁,不進 sitemap。
  integrations: [sitemap({ filter: (page) => !page.includes("/f/") })],
  // 「欸! 粗哥」(Hey! My Bro)產品頁還沒寫,先把路由佔起來導去 404;
  // 之後補上 src/pages/products/heymybro.astro 時把這段拿掉。
  // (隱私權政策 /products/heymybro/privacy 不受影響,已經可以看)
  redirects: {
    "/products/heymybro": "/404",
    // 洄瀾樂齡 2026-09 更名銀足樂齡、2026-12 改名樂伴,舊連結導到新頁
    "/huilan": "/active-aging",
    // 2026-12 官網只留 SilverSole,其他產品頁下架
    "/technology": "/services",
    "/products": "/products/silversole",
    "/products/quickplate": "/products/silversole",
    "/products/bridgemate": "/products/silversole",
    "/products/easycare": "/products/silversole",
  },
  markdown: {
    rehypePlugins: [rehypeWrapTables, rehypeKeepWords],
  },
  build: {
    // 頁面 CSS 很小,直接內聯省一個阻塞請求
    inlineStylesheets: "always",
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
