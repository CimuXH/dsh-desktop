// 这个脚本运行在 DSH 页面中，只做一件事：判断页面当前是深色还是浅色。
// 检测到变化后，它会通知外面的自定义标题栏一起换色。

const { ipcRenderer } = require('electron')

let lastTheme = ''

function textSaysTheme(text) {
  const value = String(text || '').toLowerCase()
  if (/dark|night|深色|暗色/.test(value)) return 'dark'
  if (/light|day|浅色|亮色/.test(value)) return 'light'
  return null
}

function themeFromBackground(element) {
  if (!element) return null

  const color = getComputedStyle(element).backgroundColor
  const match = color.match(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)(?:[, /]+([\d.]+))?\)/)
  if (!match) return null

  const red = Number(match[1])
  const green = Number(match[2])
  const blue = Number(match[3])
  const alpha = match[4] === undefined ? 1 : Number(match[4])
  if (alpha < 0.2) return null

  // 人眼对绿色最敏感，所以三个颜色的权重并不相同。
  const brightness = red * 0.299 + green * 0.587 + blue * 0.114
  return brightness < 128 ? 'dark' : 'light'
}

function detectTheme() {
  const root = document.documentElement
  const body = document.body

  // 大部分网页会把主题写在 html/body 的 class 或 data-theme 上。
  const themeText = [
    root?.className,
    root?.getAttribute('data-theme'),
    root?.getAttribute('data-color-mode'),
    body?.className,
    body?.getAttribute('data-theme'),
    body?.getAttribute('data-color-mode')
  ].join(' ')

  const explicitTheme = textSaysTheme(themeText)
  if (explicitTheme) return explicitTheme

  // 如果没有明确标记，就根据页面背景的明暗判断。
  const elements = [body, root, document.querySelector('#root'), document.querySelector('main')]
  for (const element of elements) {
    const result = themeFromBackground(element)
    if (result) return result
  }

  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function reportTheme() {
  const theme = detectTheme()
  if (theme === lastTheme) return
  lastTheme = theme
  ipcRenderer.sendToHost('dsh-theme', theme)
}

window.addEventListener('DOMContentLoaded', () => {
  reportTheme()

  // 设置页切换主题时，页面通常会修改 class/style；观察这些修改即可实时跟随。
  const observer = new MutationObserver(reportTheme)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'],
    childList: true,
    subtree: true
  })

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reportTheme)
})
