import {watch, readFileSync, existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn, spawnSync} from 'node:child_process'

const [folder, owner, mode] = process.argv.slice(2)
const ownerPid = Number(owner)
if (!folder || !Number.isSafeInteger(ownerPid) || ownerPid < 1) process.exit(2)

const stateFile = join(folder, 'state.json')
const choices = ['luna', 'sol', 'terra', 'astra']
const live = mode === 'live'
const commandExists = command => spawnSync(command, ['--version'], {stdio: 'ignore', timeout: 2000}).status === 0
const program = commandExists('yad') ? 'yad' : commandExists('zenity') ? 'zenity' : null
if (!program) process.exit(0)

let lastState = ''
let dialog = null
let dismissed = false

function show() {
  if (dismissed || !existsSync(stateFile)) return
  let state
  try { state = JSON.parse(readFileSync(stateFile, 'utf8')) } catch { return }
  const key = JSON.stringify(state)
  if (key === lastState) return
  lastState = key
  dialog?.kill()
  const label = `ModelPilot ${state.state}  ${state.index}/${state.total}\n${state.model} · ${state.effort}`
  const args = program === 'yad'
    ? ['--list', '--title=ModelPilot', '--width=390', '--height=160', '--center', '--no-headers', '--column=Status', label]
    : ['--info', '--title=ModelPilot', '--width=390', '--text=' + label, '--no-wrap']
  if (live) {
    for (const [index, choice] of choices.entries()) args.push(`--${program === 'yad' ? 'button' : 'extra-button'}=${choice}${program === 'yad' ? ':' + (20 + index) : ''}`)
  }
  if (program === 'yad') args.push('--button=Close:1')
  const opened = spawn(program, args, {stdio: ['ignore', 'pipe', 'ignore']})
  dialog = opened
  let answer = ''
  opened.stdout?.on('data', chunk => { answer += chunk.toString() })
  opened.on('error', () => { dismissed = true })
  opened.on('exit', code => {
    if (opened !== dialog) return
    if (state.state === 'Complete' || state.state === 'Stopped') {
      dismissed = true
      return
    }
    if (live) {
      const selected = program === 'yad' ? choices[code - 20] : choices.find(choice => answer.trim() === choice)
      if (selected) {
        process.stdout.write(selected + '\n')
        lastState = ''
        setTimeout(show, 150)
        return
      }
    }
    dismissed = true
  })
}

const watcher = watch(folder, show)
const timer = setInterval(() => {
  try { process.kill(ownerPid, 0) } catch {
    watcher.close()
    dialog?.kill()
    clearInterval(timer)
    process.exit(0)
  }
}, 1000)
show()
