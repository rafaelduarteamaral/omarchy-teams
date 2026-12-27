const nav=document.querySelector('nav')
const refresh=document.querySelector('footer button')
const pt=navigator.language.startsWith('pt')
if (!pt) {
  document.documentElement.lang='en'
  document.querySelector('small').textContent='ACCOUNTS'
  refresh.textContent='↻　Reopen Teams'
}
refresh.onclick=()=>sidebar.refresh()
sidebar.onChange(({accounts,active})=>{
  accounts.forEach(({name,count},i)=>{
    let button=nav.children[i]
    if (!button) {
      button=document.createElement('button')
      button.title=name
      const icon=document.createElement('i')
      icon.textContent=Array.from(name.trim())[0].toUpperCase()
      icon.style.setProperty('--tone',['#b4bcff','#9bdece','#efc19d','#d9b4ef'][i%4])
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
