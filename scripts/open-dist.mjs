// Open the freshly built single-file app in the default browser.
// Cross-platform, dependency-free.
import { execFile } from 'node:child_process'
import { platform } from 'node:process'

const file = 'dist/index.html'

const [cmd, args] =
  platform === 'win32'
    ? ['cmd', ['/c', 'start', '', file]]
    : platform === 'darwin'
      ? ['open', [file]]
      : ['xdg-open', [file]]

execFile(cmd, args, (err) => {
  if (err) {
    console.error(`Could not open ${file} automatically. Open it manually.`)
    process.exit(1)
  }
})
