// main.js 是 Electron 的“主进程”。
// 它负责创建窗口、启动 dsh web，以及响应最小化/最大化/关闭按钮。

const { app, BrowserWindow, ipcMain, Menu } = require('electron')
const { spawn, spawnSync } = require('node:child_process')
const http = require('node:http')
const path = require('node:path')

const DSH_URL = 'http://127.0.0.1:3080'

let mainWindow = null
let dshProcess = null
let dshStartedByThisApp = false
let dshIsStarting = false
let appIsQuitting = false

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data)
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    transparent: true,
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  })

  Menu.setApplicationMenu(null)
  mainWindow.loadFile(path.join(__dirname, 'index.html'))

  mainWindow.once('ready-to-show', () => mainWindow.show())

  // 让网页知道窗口是否最大化，以便最大化时取消圆角和外边距。
  const reportWindowState = () => {
    sendToRenderer('window:maximized', mainWindow.isMaximized())
  }
  mainWindow.on('maximize', reportWindowState)
  mainWindow.on('unmaximize', reportWindowState)

  // 本地外壳加载完成后，再启动 DSH，避免“启动中”消息发送得太早。
  mainWindow.webContents.once('did-finish-load', () => {
    reportWindowState()
    startDsh()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// 尝试连接 3080 端口。能连上就说明 DSH 已经可以使用。
function canReachDsh() {
  return new Promise((resolve) => {
    const request = http.get(DSH_URL, (response) => {
      response.resume()
      resolve(true)
    })

    request.setTimeout(1000, () => {
      request.destroy()
      resolve(false)
    })
    request.on('error', () => resolve(false))
  })
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function startDsh() {
  if (dshIsStarting) return
  dshIsStarting = true

  sendToRenderer('dsh:status', {
    type: 'starting',
    message: '正在检查 DSH 服务…'
  })

  // 如果用户已经在别的终端启动了 dsh web，直接复用它。
  if (await canReachDsh()) {
    dshIsStarting = false
    sendToRenderer('dsh:status', { type: 'ready', url: DSH_URL })
    return
  }

  sendToRenderer('dsh:status', {
    type: 'starting',
    message: '正在运行系统中的 dsh web，请稍候…'
  })

  const recentOutput = []
  let processExited = false

  try {
    // 默认用户已经安装 Node.js 和 DSH，并且能在终端执行 dsh web。
    // Windows 的 dsh 是 .cmd 文件，所以通过系统 shell 启动。
    const command = process.platform === 'win32' ? 'dsh.cmd web' : 'dsh'
    const commandArguments = process.platform === 'win32' ? [] : ['web']

    dshProcess = spawn(command, commandArguments, {
      cwd: process.cwd(),
      windowsHide: true,
      shell: process.platform === 'win32',
      env: { ...process.env, NO_COLOR: '1' }
    })
    dshStartedByThisApp = true

    const rememberOutput = (data) => {
      const lines = data.toString().split(/\r?\n/).filter(Boolean)
      recentOutput.push(...lines)
      if (recentOutput.length > 12) recentOutput.splice(0, recentOutput.length - 12)
    }

    dshProcess.stdout.on('data', rememberOutput)
    dshProcess.stderr.on('data', rememberOutput)
    dshProcess.on('error', (error) => {
      processExited = true
      rememberOutput(error.message)
    })
    dshProcess.on('exit', () => {
      processExited = true
      dshProcess = null
    })

    // 最多等待两分钟。通常几秒钟即可，较慢的电脑可能需要更久。
    for (let attempt = 0; attempt < 240; attempt += 1) {
      if (await canReachDsh()) {
        dshIsStarting = false
        sendToRenderer('dsh:status', { type: 'ready', url: DSH_URL })
        return
      }
      if (processExited) break
      await wait(500)
    }

    const details = recentOutput.join('\n') || '没有收到 DSH 的错误信息。'
    throw new Error(`DSH 没有成功启动。\n\n${details}`)
  } catch (error) {
    dshIsStarting = false
    sendToRenderer('dsh:status', {
      type: 'error',
      message: error.message
    })
  }
}

function stopDsh() {
  if (!dshStartedByThisApp || !dshProcess || dshProcess.killed) return

  const processId = dshProcess.pid
  if (process.platform === 'win32') {
    // dsh.cmd 会再创建 Node 子进程，所以 Windows 下结束整个进程树。
    // 使用同步调用，确保 Electron 退出前 taskkill 已经执行完毕。
    spawnSync('taskkill', ['/pid', String(processId), '/t', '/f'], {
      windowsHide: true,
      stdio: 'ignore'
    })
  } else {
    dshProcess.kill('SIGTERM')
  }
}

// 自定义标题栏按钮通过这些 IPC 消息控制真正的桌面窗口。
ipcMain.on('window:minimize', () => mainWindow?.minimize())
ipcMain.on('window:toggle-maximize', () => {
  if (!mainWindow) return
  mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize()
})
ipcMain.on('window:close', () => mainWindow?.close())
ipcMain.on('dsh:retry', () => startDsh())

app.whenReady().then(createWindow)

app.on('before-quit', () => {
  appIsQuitting = true
  stopDsh()
})

app.on('window-all-closed', () => {
  if (!appIsQuitting) stopDsh()
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
