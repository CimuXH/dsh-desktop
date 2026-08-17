// renderer.js 控制用户能看到的本地界面：标题栏、加载提示和 DSH webview。

const DSH_URL = 'http://127.0.0.1:3080'

const titlebar = document.querySelector('#titlebar')
const minimizeButton = document.querySelector('#minimizeButton')
const maximizeButton = document.querySelector('#maximizeButton')
const closeButton = document.querySelector('#closeButton')
const loadingPanel = document.querySelector('#loadingPanel')
const spinner = document.querySelector('#spinner')
const statusTitle = document.querySelector('#statusTitle')
const statusMessage = document.querySelector('#statusMessage')
const errorDetails = document.querySelector('#errorDetails')
const retryButton = document.querySelector('#retryButton')
const dshView = document.querySelector('#dshView')
const exitDialog = document.querySelector('#exitDialog')
const cancelExitButton = document.querySelector('#cancelExitButton')
const confirmExitButton = document.querySelector('#confirmExitButton')
const maximizeIcon = maximizeButton.querySelector('.maximize-icon')

let dshPageHasBeenOpened = false

// webview 的 preload 必须使用绝对 file URL。
dshView.preload = new URL('dsh-preload.js', window.location.href).toString()

function applyTheme(theme) {
  document.body.dataset.theme = theme === 'dark' ? 'dark' : 'light'
}

function showStarting(message) {
  loadingPanel.classList.remove('hidden')
  spinner.classList.remove('hidden')
  statusTitle.textContent = '正在启动 DSH'
  statusMessage.textContent = message
  errorDetails.hidden = true
  retryButton.hidden = true
}

function showError(message) {
  loadingPanel.classList.remove('hidden')
  spinner.classList.add('hidden')
  statusTitle.textContent = 'DSH 启动失败'
  statusMessage.textContent = '请确认已安装 Node.js，并检查下面的错误信息。'
  errorDetails.textContent = message
  errorDetails.hidden = false
  retryButton.hidden = false
}

function openDshPage(url) {
  if (!dshPageHasBeenOpened) {
    dshPageHasBeenOpened = true
    dshView.src = url || DSH_URL
  }
  dshView.classList.add('visible')
  loadingPanel.classList.add('hidden')
}

function showExitDialog() {
  exitDialog.hidden = false
  cancelExitButton.focus()
}

function hideExitDialog() {
  exitDialog.hidden = true
  closeButton.focus()
}

minimizeButton.addEventListener('click', () => window.desktop.minimize())
maximizeButton.addEventListener('click', () => window.desktop.toggleMaximize())
closeButton.addEventListener('click', showExitDialog)
titlebar.addEventListener('dblclick', () => window.desktop.toggleMaximize())

cancelExitButton.addEventListener('click', hideExitDialog)
confirmExitButton.addEventListener('click', () => window.desktop.close())
exitDialog.addEventListener('click', (event) => {
  if (event.target === exitDialog) hideExitDialog()
})

document.addEventListener('keydown', (event) => {
  if (!exitDialog.hidden && event.key === 'Escape') hideExitDialog()
})

retryButton.addEventListener('click', () => {
  showStarting('正在重新尝试…')
  window.desktop.retryDsh()
})

window.desktop.onWindowMaximized((isMaximized) => {
  document.body.classList.toggle('maximized', isMaximized)
  maximizeIcon.classList.toggle('is-restore', isMaximized)
  maximizeButton.title = isMaximized ? '还原' : '最大化'
  maximizeButton.setAttribute('aria-label', isMaximized ? '还原' : '最大化')
})

window.desktop.onDshStatus((status) => {
  if (status.type === 'ready') openDshPage(status.url)
  if (status.type === 'starting') showStarting(status.message)
  if (status.type === 'error') showError(status.message)
})

// 接收 DSH 页面里 dsh-preload.js 发来的主题变化。
dshView.addEventListener('ipc-message', (event) => {
  if (event.channel === 'dsh-theme') applyTheme(event.args[0])
})

dshView.addEventListener('did-fail-load', (event) => {
  // -3 表示页面跳转被新导航取代，不是真正的加载失败。
  if (event.errorCode !== -3) {
    showError(`页面加载失败：${event.errorDescription} (${event.errorCode})`)
  }
})

// DSH 还没报告主题前，先跟随操作系统主题，避免启动时颜色突变。
applyTheme(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
