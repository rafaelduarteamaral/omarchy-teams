module.exports=function chat() {
  const nav=document.querySelector('[data-tid="app-bar-chat"],[data-tid="app-bar-chat-button"],button[aria-label^="Chat,"],button[aria-label^="Chat "],button[aria-label^="Bate-papo,"]')
  if(!nav) return null
  const badge=nav.querySelector('[data-tid*="badge"],.fui-CounterBadge')
  const number=badge?.textContent.trim().match(/^\d{1,6}\+?$/) || nav.getAttribute('aria-label')?.match(/\b\d{1,6}\+?/)
  return number?.[0] || (badge?'•':'0')
}
