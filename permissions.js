const permissions=new Set(['media','notifications','fullscreen','clipboard-sanitized-write'])
function teams(u) {
  try {
    const {protocol,hostname,port}=new URL(u)
    return protocol==='https:' && !port && /(^|\.)teams\.(microsoft\.com|live\.com|cloud\.microsoft)$/.test(hostname)
  } catch { return false }
}

function allowed(wc,p,origin) {
  return permissions.has(p) && teams(origin) && (!wc || teams(wc.getURL()))
}

let pending=false
function install(session,pick) {
  session.setPermissionCheckHandler(allowed)
  session.setPermissionRequestHandler((wc,p,cb,d)=>cb(allowed(wc,p,d.requestingUrl)))
  session.setDisplayMediaRequestHandler(async (request,callback)=>{
    const {frame,securityOrigin,userGesture,videoRequested}=request
    const trusted=()=>frame && !frame.isDestroyed() && teams(frame.top?.url)
      && teams(securityOrigin) && new URL(frame.url).origin===new URL(securityOrigin).origin
    if (pending || !userGesture || !videoRequested) return callback(null)
    pending=true
    let result=null
    try {
      if (trusted()) {
        const video=await pick(frame)
        if (video && trusted()) result={video}
      }
    } catch (error) {
      console.warn('Teams screen selection failed:',error?.message || String(error))
    } finally {
      pending=false
      callback(result)
    }
  })
}

async function pickScreen() {
  if (process.env.XDG_SESSION_TYPE!=='wayland' || !process.env.WAYLAND_DISPLAY) return null
  const {desktopCapturer}=require('electron')
  // PipeWire returns the single source selected in the Hyprland portal.
  const sources=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:0,height:0}})
  return sources.length===1 ? sources[0] : null
}
module.exports={teams,allowed,install,pickScreen}
