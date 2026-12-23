/** 「U-start」的連字號後面加上不可斷行字元,標題才不會斷成「U-/start」 */
export const keepWords = (s: string) =>
  s.replaceAll("U-start", "U-\u2060start");

/** 斷詞工具認不出的專有名詞 */
const NAMES = [
  "桃園之星",
  "低碳生活",
  "智慧健康日",
  "創天下",
  "尤努斯",
  "中正大學",
  "中原大學",
  "青年署",
  "超高齡",
  "雲創盃",
  "醫工日",
  "大專組",
  "學生組",
  "數位發展部",
  "指揮部",
];
const segmenter = new Intl.Segmenter("zh-TW", { granularity: "word" });
const glue = (w: string) =>
  /[\u4e00-\u9fff]/.test(w) ? [...w].join("\u2060") : w;

/** 標題用:中文只在詞和詞之間換行,不把「桃園之星」切成兩行 */
export const keepTitle = (s: string) =>
  keepWords(
    s
      .split(new RegExp(`(${NAMES.join("|")})`))
      .map((part) =>
        NAMES.includes(part)
          ? glue(part)
          : [...segmenter.segment(part)].map((x) => glue(x.segment)).join(""),
      )
      .join(""),
  );
