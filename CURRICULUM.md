# WORDCORE 課程設計（第 1 章，十關）

對象：12–15 歲，不分性別。同時練程式設計、高棉文、英文閱讀與數學。高棉文只以高棉文字＋英文對照呈現，**不使用英文拼音**。

第 1 章只有一個目標：讓孩子想玩第 11 關。先好玩，再加量。

## 設計原則

1. **先贏再學**：第 1 關三次點擊就過，沒有題目也沒有教學視窗。五關版第一關要 11 個積木加 3 題測驗才有第一次勝利，太晚。
2. **每關只教一個新的程式概念**，最多 2 個新字、最多 3 個 Gate。五關版第三關就出現巢狀 IF/ELSE。
3. **Word Gate 只考前面關卡的字**，隔一關再想起來才算複習。
4. **每關都要不同**：不可以有兩關共用同一個解答。五關版的第 3、5 關解答一字不差，魔王等於重玩。測試會擋。
5. **題目要跟 BYTE 正在做的事有關**：樓梯要幾個命令、迴圈跑了幾次、雷射花多少能量。
6. **答錯是資訊，不是懲罰**：給提示、可再選，不扣命。
7. **一直有下一個東西可拿**：劇情一句、訊息一字、造型一個。第 10 關打開門，但留下新的疑問。
8. **手機優先檢查**：棋盤、命令、RUN 要在同一個畫面。五關版手機要捲過整篇劇情才看得到第一個命令按鈕。

前七條的機械部分由 `tests/game.test.mjs` 的 pacing 測試把關。

## 十關課程表

| 關卡 | 程式概念 | 新高棉文 | 複習字 | 數學／英文 |
| --- | --- | --- | --- | --- |
| 01 WAKE UP | Commands | ទៅ go | — | — |
| 02 FIRST TURN | Sequence | ឆ្វេង left、ស្តាំ right | go | — |
| 03 ZAP IT | Actions | បាញ់ shoot | left | — |
| 04 LONG ROAD | Loops | លឿន fast | shoot | 數格子決定迴圈次數 |
| 05 STAIRWAY | Patterns | បើក open、លេខ number | fast | 數學：規律 10 × 4 |
| 06 GLITCH NEST | Combine | បូក add、ដក subtract | open | 數學：2x + 1 = 15 |
| 07 BUG HUNT | Debugging | កូដ code、មនុស្សយន្ត robot | number | 英文：before / twice |
| 08 BLACKOUT | Conditionals | ខ្លាំង strong、ឆ្លាត smart | robot | 英文：otherwise = ELSE |
| 09 DEEP SIGNAL | Agents | ថាមពល energy、ឈ្នះ win | smart、code | 數學：20 − 3 × (2 + 3) |
| 10 GLITCH PRIME | Boss | ទ្វារ door | win、robot、smart、open | 數學：反比例；高棉文：讀懂整句 |

第 10 關的訊息 `មនុស្សយន្តឆ្លាតបើកទ្វារ`（The smart robot opens the door）由四個學過的字組成，順便帶出高棉文形容詞放在名詞後面。第 10 關也刻意讓第 9 關「射一次就走」的寫法失敗，逼出 `ELSE`。

## 高棉文課程路線（之後擴充）

- **第 1 章（L1–L10，已實作，16 字）**：見上表。
- **第 2 章（L11–L20，待做，每關最多 2 字）**：
  - 日常生活與移動：ទីក្រុង city、ផ្ទះ house、សាលា school（拼字需母語者確認）
  - 學習與指令：រៀន learn、សរសេរ write、អាន read
  - 人與角色：គ្រូ teacher、សិស្ស student、មិត្ត friend
  - 自然與資料：ទន្លេ river、ភ្នំ mountain、មេឃ sky/weather
  - 大小與品質：ធំ big、តូច small、ល្អ good
- 每個字入庫前檢查：常用、12–15 歲生活相關、拼字正確、英文一對一意思清楚、可造句；所有新增高棉文由母語者校對。目前無錄音檔，正式版應補 16 個字的母語錄音。

## 數學課程路線（12–15 歲，中學前期）

| 階段 | 對應關卡 | 主題 | 例子 |
| --- | --- | --- | --- |
| 1（已實作） | L5、L6 | Number patterns、Linear equations | `10 x 4`、`2x + 1 = 15` |
| 2（已實作） | L9、L10 | Order of operations、Inverse proportion | 雷射能量、機器人開門時間 |
| 3 | L11 之後 | Fractions、Percentages | `3/4 + 1/8`、`20% of 60` |
| 4 | 之後 | Ratios、Coordinates、Negative numbers | 比例分配、數線距離 |
| 5 | 之後 | Basic probability、Area、Multi-step equations | 骰子機率、長方形面積、`2(x+3)=14` |

數學題設計規則：每題 1–2 個運算步驟、三個選項、提示只給下一步、答對給完整算式；避免需要大人解釋的冷僻符號。數學與程式主題互相呼應（pattern ↔ loop、equation ↔ 條件與規則）。

## 之後怎麼加一關（維護清單）

1. `public/js/levels.js`：地圖、`talk`（玩家唯一必讀的文字，要含指示）、`win`、`cores`、`gates`、`reviewWords`、`par`、`aiLog`。Gate 有三種：`{word, mode}`、`{type:'math', problem}`、`{type:'read', problem}`；地圖 `a,b,c...` 對應 `gates` 順序，`X` 是 Glitch，`B` 是 3 滴血的魔王。需要預載程式就加 `START_PROGRAMS`。
2. `public/js/words.js`：新字的 `level` 要等於第一次出現的關卡。
3. `public/js/math.js`：新題目，`subject` 為 `math`、`english` 或 `khmer`。
4. `public/js/hints.js`：至少 2 個分步提示與 `SOLUTIONS`。
5. `LEVEL_IDS` 在 `public/js/save.js` 與 `src/worker.js` 都要加。只在後面加關不用動 `CAMPAIGN`；重新編號既有關卡才要加 1（會清掉舊星數）。
6. 造型解鎖門檻在 `public/js/skins.js`，最高門檻不可超過總星數。
7. 跑測試，再用手機尺寸實際玩一次。
