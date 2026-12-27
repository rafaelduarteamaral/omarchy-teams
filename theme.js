const fs = require('node:fs')
const path = require('node:path')
const {execFile} = require('node:child_process')
const {promisify} = require('node:util')
const run = promisify(execFile)

function read(file) {
  try { return fs.readFileSync(file,'utf8') } catch { return '' }
}
function parse(colors, shell, font, radius) {
  const palette = Object.fromEntries(Array.from(colors.matchAll(
    /^\s*([\w-]+)\s*=\s*["']?(#[\da-f]{6})["']?\s*(?:#.*)?$/gim
  ), m => [m[1],m[2]]))
  const bg = palette.background || '#191919'
  const luminance = hex => hex.slice(1).match(/../g).reduce((sum,part,i)=>{
    const c = parseInt(part,16)/255
    return sum + [0.2126,0.7152,0.0722][i]*(c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4)
  },0)
  const light = luminance(bg)>0.179
  const fg = palette.foreground || (light?'#191919':'#eeeeee')
  const accent = palette.accent || palette.color4 || (light?'#325997':'#ffd60a')
  const sizes = [...shell.matchAll(/^\s*base-size\s*=\s*(\d+)/gm)]
  const size = Math.max(10,Math.min(24,Number(sizes.at(-1)?.[1])||12))
  return {bg,fg,accent,light,size,font,
    ink:luminance(accent)>0.179?'#000000':'#ffffff',
    detail:palette.dark_foreground || palette.cursor || fg,
    radius:Math.max(0,Math.min(16,Number(radius)||0)),
    width:Math.max(184,Math.round(size*15.5))}
}
function watch(onChange) {
  const home = require('node:os').homedir()
  const state = path.join(process.env.XDG_STATE_HOME||path.join(home,'.local/state'),'omarchy')
  const config = process.env.XDG_CONFIG_HOME||path.join(home,'.config')
  const current = path.join(state,'current')
  const theme = path.join(current,'theme')
  const settings = path.join(config,'omarchy')
  let watchers=[], timer, revision=0
  function schedule() {
    clearTimeout(timer)
    timer=setTimeout(refresh,180)
  }
  async function refresh() {
    const id=++revision
    watchers.forEach(w=>w.close())
    watchers=[]
    for (const [dir,files] of [[state,['current']],[current,['theme','theme.generation']],
      [theme,['colors.toml','shell.toml']],[settings,['shell.toml','language']],
      [path.join(config,'fontconfig'),null],[path.join(config,'hypr'),null]]) {
      try {
        const w=fs.watch(dir,(_,name)=>{if(!name || !files || files.includes(name)) schedule()})
        w.on('error',schedule)
        watchers.push(w)
      } catch {}
    }
    const [font,rounding]=await Promise.all([
      run('omarchy',['font','current'],{timeout:1500}).catch(()=>({stdout:''})),
      run('hyprctl',['getoption','decoration:rounding','-j'],{timeout:1500}).catch(()=>({stdout:''}))
    ])
    if(id!==revision) return
    const colors=read(path.join(theme,'colors.toml'))
    const shell=read(path.join(theme,'shell.toml'))+'\n'+read(path.join(settings,'shell.toml'))
    const radius=rounding.stdout.match(/"int"\s*:\s*(\d+)/)?.[1]
    onChange({...parse(colors,shell,font.stdout.trim()||'monospace',radius),
      language:read(path.join(settings,'language')).trim()})
  }
  return refresh()
}
module.exports={parse,watch}
