// Runs in the Teams document. Return only a number, a dot or null.
function activity() {
  const prefix = document.title.match(/^\s*\((\d{1,6}\+?)\)/)
  if (prefix) return prefix[1]
  const nav = document.querySelector('[data-tid="app-bar-activity"],[data-tid="app-bar-activity-button"],button[aria-label^="Activity"],button[aria-label^="Atividade"]')
  if (!nav) return null
  const badge = nav.querySelector('[data-tid*="badge"],.fui-CounterBadge')
  const number = badge?.textContent.trim().match(/^\d{1,6}\+?$/)
    || nav.getAttribute('aria-label')?.match(/\b\d{1,6}\+?/)
  return number?.[0] || (badge ? '•' : '0')
}
module.exports = activity
