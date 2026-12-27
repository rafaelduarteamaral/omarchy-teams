// These functions run inside Teams. Only inspect rendered calendar controls.
function openCalendar() {
  const button=document.querySelector('[data-tid="app-bar-calendar"],[data-tid="app-bar-calendar-button"],[data-tid="app-bar-calendar.v2"],[data-app-id="com.microsoft.teamspace.tab.calendar"],[role="navigation"] [aria-label="Calendário"],[role="navigation"] [aria-label="Calendar"],button[aria-label="Calendário"],button[aria-label="Calendar"],[role="tab"][aria-label="Calendar"],[role="tab"][aria-label="Calendário"]')
  if(!button) return false
  if(button.getAttribute('aria-selected')!=='true' && button.getAttribute('aria-pressed')!=='true') button.click()
  return true
}
function readCalendar() {
  const events=[]
  const seen=new Set()
  const selector='[data-event-id],[data-calendar-event],[data-calitemid],[data-tid*="calendar-event"],[data-tid*="calendarEvent"],[data-tid*="meeting-card"],[data-start],.fc-event,[role="button"][aria-label],[role="option"][aria-label]'
  for(const el of Array.from(document.querySelectorAll(selector)).slice(0,1800)) {
    if(!el.getClientRects().length || el.closest('[aria-hidden="true"],[role="navigation"]')) continue
    const label=(el.getAttribute('aria-label') || el.title || el.innerText || '').replace(/\s+/g,' ').trim().slice(0,420)
    const start=el.getAttribute('data-start') || el.getAttribute('data-start-time') || el.querySelector('time[datetime]')?.dateTime || ''
    if(!label || (!start && !/\b\d{1,2}:\d{2}\b|dia inteiro|all day/i.test(label))) continue
    if(!start && !el.matches('[data-event-id],[data-calendar-event],[data-calitemid],[data-tid*="calendar"],.fc-event') &&
       !/\d{1,2}:\d{2}.*\d{1,2}:\d{2}|dia inteiro|all day/i.test(label)) continue
    const key=start+'|'+label
    if(seen.has(key)) continue
    seen.add(key)
    events.push({label,start:start.slice(0,64)})
    if(events.length>=150) break
  }
  return events
}
function normalize({label,start},now=new Date()) {
  if(typeof label!=='string' || !label || typeof start!=='string') return null
  let timestamp=/^\d{4}-\d\d-\d\dT/.test(start)?Date.parse(start):NaN
  const text=label.toLowerCase()
  const months='jan fev mar abr mai jun jul ago set out nov dez'.split(' ')
  const monthIndex=m=>Math.max(months.indexOf(m.slice(0,3)),'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m.slice(0,3)))
  const pt=text.match(/\b(\d{1,2}) de ([a-zç]+)(?: de (\d{4}))?/)
  const en=text.match(/\b([a-z]+) (\d{1,2})(?:, (\d{4}))?/)
  const time=text.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?/)
  if(!Number.isFinite(timestamp) && time && (pt || en)) {
    const month=monthIndex(pt?pt[2]:en[1])
    const day=Number(pt?pt[1]:en[2])
    const year=(pt||en)[3]
    const hour=time[3]?Number(time[1])%12+(time[3]==='pm'?12:0):Number(time[1])
    if(month>=0 && day>0 && day<=31 && hour<24 && Number(time[2])<60) {
      const date=new Date(Number(year)||now.getFullYear(),month,day,hour,Number(time[2]))
      if(!year && Math.abs(date-now)>183*86400000) date.setFullYear(date.getFullYear()+(date<now?1:-1))
      timestamp=date.getTime()
    }
  }
  return {title:label.slice(0,420),start:Number.isFinite(timestamp)?timestamp:null}
}
module.exports={openCalendar,readCalendar,normalize}
