---
title: "Markdown 语法与排版速查"
description: "常用 Markdown 基础语法对照，以及本站支持的批注提示框、折叠章节、数学公式与流程图扩展写法。"
date: "2026-04-16"
tags: ["杂学"]
---

整理了日常写作最常用的 Markdown 基础语法，并附上了本站针对技术笔记与长文阅读定制的扩展排版语法。完整规范亦可参阅 [Markdown 官方中文速查表](https://markdown.com.cn/cheat-sheet.html)。

## 标题与文本强调

正文内建议从二级标题 `##` 开始组织大章节（文章主标题已由顶部元数据 `title` 自动生成，二级标题会自动生成左侧目录与古铜章节编号）。

```markdown
## 二级章节标题
### 三级子标题

普通正文中的 **加粗重点**、*斜体微调*、***粗斜体*** 与 `行内代码`。
```
<div class="folio-preview" data-label="渲染效果">
  <p style="margin:0 0 8px;font-family:var(--folio-serif);font-size:1.13rem;font-weight:600;color:var(--folio-ink);">三级子标题示例</p>
  <p style="margin:0;">普通正文中的 <strong>加粗重点</strong>、<em>斜体微调</em>、<strong><em>粗斜体</em></strong> 与 <code>行内代码</code>。</p>
</div>

## 段落、换行与分割线

段落之间留出一个**空行**即可自然分段；若想在同一段落内部强制换行，可在行尾敲两个空格或直接使用列表。章节大幅转折时可用 `---` 插入细分割线。

```markdown
第一段文字，段落之间空一行。

第二段文字。
---
分割线下方的另一节内容。
```
<div class="folio-preview" data-label="渲染效果">
  <p>第一段文字，段落之间空一行。</p>
  <p>第二段文字。</p>
  <hr style="margin:1.2em 0;" />
  <p>分割线下方的另一节内容。</p>
</div>

## 引用与列表

使用 `>` 书写文献摘录或金句引用；有序列表用 `1.`，无序列表用 `-`，缩进两个空格即可嵌套子列表。

```markdown
> 好的版式应当像擦干净的取景器玻璃，让内容本身清晰浮现。

- 核心模块
  1. 数据采集与同步
  2. 状态可视化呈现
```
<div class="folio-preview" data-label="渲染效果">
  <blockquote><p>好的版式应当像擦干净的取景器玻璃，让内容本身清晰浮现。</p></blockquote>
  <ul>
    <li>核心模块
      <ol>
        <li>数据采集与同步</li>
        <li>状态可视化呈现</li>
      </ol>
    </li>
  </ul>
</div>

## 代码块、链接与图片

使用三个反引号 ```` ``` ```` 并注明语言名（如 `c`、`python`、`bash`），页面会自动渲染为带语言角标与一键 `[复制]` 按钮的印相代码框：

````markdown
```python
def calc_kcal(carb: float, protein: float, fat: float) -> float:
    return carb * 4 + protein * 4 + fat * 9
```
````

```python
def calc_kcal(carb: float, protein: float, fat: float) -> float:
    return carb * 4 + protein * 4 + fat * 9
```

超链接与图片写法如下（若在同一段落内连续放两张独立图片，页面会自动排成**双联画册并排布局**，点击任意图片可打开暗房放大灯箱）：

```markdown
- 链接写法：[ACCIRE 主站](https://www.accire.cn/) 或直接写 <accireyy@gmail.com>
- 单张图片：![图注说明](./example.jpg)
```

## 数据表格

使用竖线 `|` 与连字符 `---` 绘制三线数据表，数字列会自动启用等宽对齐：

```markdown
| 传感器型号 | 接口类型 | 采样分辨率 | 典型功耗 |
| :--- | :--- | :--- | :--- |
| 线性霍尔 A | Analog | 12-bit ADC | `2.4 mA` |
| 三轴磁传感 B | SPI / I2C | 16-bit | `0.8 mA` |
```

| 传感器型号 | 接口类型 | 采样分辨率 | 典型功耗 |
| :--- | :--- | :--- | :--- |
| 线性霍尔 A | Analog | 12-bit ADC | `2.4 mA` |
| 三轴磁传感 B | SPI / I2C | 16-bit | `0.8 mA` |

## 本站专属扩展语法

### 1. 批注提示框（Callouts）

在引用块首行写入 `[!NOTE]`、`[!TIP]`、`[!IMPORTANT]` 或 `[!WARNING]`（后面可跟自定义标题），即可生成结构化旁注框：

```markdown
> [!TIP] 实操要点
> 用来收纳补充背景、关键经验或避坑提醒，不打断主干阅读节奏。

> [!WARNING] 避坑提醒
> 高风险边界条件或易错参数建议用警示框单独标出。
```

> [!TIP] 实操要点
> 用来收纳补充背景、关键经验或避坑提醒，不打断主干阅读节奏。

> [!WARNING] 避坑提醒
> 高风险边界条件或易错参数建议用警示框单独标出。

### 2. 数学公式（KaTeX 按需渲染）

行内公式用单美元符包裹（如 `$V_{out} = S \cdot B + V_{OQ}$` → $V_{out} = S \cdot B + V_{OQ}$），独立公式块用双美元符包裹（仅在包含公式的文章里自动加载样式，普通文章零开销）：

```markdown
$$
B_{eff} = \sqrt{B_x^2 + B_y^2 + B_z^2}
$$
```

$$
B_{eff} = \sqrt{B_x^2 + B_y^2 + B_z^2}
$$

### 3. 硬件框图与流程图（Mermaid）

使用 `mermaid` 代码块可直接绘制自适应深浅主题的矢量信号链或状态图：

````markdown
```mermaid
flowchart LR
  Hall["磁传感器阵列"] --> ADC["ADC 采样"] --> MCU["滤波与标定"] --> Host["上位机报文"]
```
````

```mermaid
flowchart LR
  Hall["磁传感器阵列"] --> ADC["ADC 采样"] --> MCU["滤波与标定"] --> Host["上位机报文"]
```

### +4. 可折叠长章节（标题前加 `+` 号）

当某篇长文包含较长的原始日志或选读附录时，在标题文字前加一个 `+` 号（如 `### +4. 可折叠长章节`），该节就会自动变成可点击收起/展开的抽屉块（右上角带 `[ − ] / [ + ]` 状态标记，打印导出 PDF 时会自动全部展开）。
