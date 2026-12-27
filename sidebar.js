const nav=document.querySelector('nav')
const refresh=document.querySelector('footer button')
let pt=true
sidebar.onTheme(theme=>{
  pt=(theme.language||navigator.language).startsWith('pt')
  document.documentElement.lang=pt?'pt-BR':'en'
  document.querySelector('small').textContent=pt?'CONTAS':'ACCOUNTS'
  refresh.querySelector('span').textContent=pt?'Reabrir Teams':'Reopen Teams'
  const style=document.body.style
  for (const key of ['bg','fg','accent','ink','detail']) style.setProperty('--'+key,theme[key])
  for (const key of ['size','radius','width']) style.setProperty('--'+key,theme[key]+'px')
  style.fontFamily=JSON.stringify(theme.font)+', monospace'
})
refresh.onclick=()=>sidebar.refresh()
sidebar.onChange(({accounts,active})=>{
  accounts.forEach(({name,count},i)=>{
    let button=nav.children[i]
    if (!button) {
      button=document.createElement('button')
      button.title=i<9?name+'  ·  Alt+'+(i+1):name
      const icon=document.createElement('kbd')
      icon.textContent=String(i+1).padStart(2,'0')
      const label=document.createElement('span')
      label.textContent=name
      button.append(icon,label,document.createElement('b'))
      button.onclick=()=>sidebar.select(i)
      nav.append(button)
    }
    button.setAttribute('aria-current',i===active)
    const badge=button.lastChild
    badge.textContent=count===null?'—':Number.parseInt(count)>99?'99+':count
    badge.title=count??(pt?'Contagem indisponível':'Count unavailable')
    badge.classList.toggle('unread',count!==null && count!=='0')
  })
})
