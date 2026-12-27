const nav=document.querySelector('nav')
const refresh=document.querySelector('footer button')
let pt=true
sidebar.onTheme(theme=>{
  pt=(theme.language||navigator.language).startsWith('pt')
  document.documentElement.lang=pt?'pt-BR':'en'
  document.querySelector('small').textContent=pt?'CONTAS':'ACCOUNTS'
  refresh.querySelector('span').textContent=pt?'Reabrir Teams':'Reopen Teams'
  labels()
  const style=document.body.style
  for (const key of ['bg','fg','accent','ink','detail']) style.setProperty('--'+key,theme[key])
  for (const key of ['size','radius','width']) style.setProperty('--'+key,theme[key]+'px')
  style.fontFamily=JSON.stringify(theme.font)+', monospace'
})
refresh.onclick=()=>sidebar.refresh()
sidebar.onChange(({accounts,active})=>{
  list=accounts
  current=active
  accounts.forEach(({name,count,chat},i)=>{
    if(chat && chat!=="0") count=chat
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
    button.querySelector('span').textContent=name
    button.title=i<9?name+'  ·  Alt+'+(i+1):name
    button.setAttribute('aria-current',i===active && !mode)
    const badge=button.lastChild
    badge.textContent=count===null?'—':Number.parseInt(count)>99?'99+':count
    badge.title=count??(pt?'Contagem indisponível':'Count unavailable')
    badge.classList.toggle('unread',count!==null && count!=='0')
  })
})

const main=document.querySelector('main')
const content=document.querySelector('#content')
const statusText=document.querySelector('output')
let mode='',list=[],current=0,agenda={}
const tr=(br,en)=>pt?br:en
function element(tag,text,parent=content) {
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
function labels() {
  for (const [key,label] of Object.entries({
    calendar:tr('Calendário','Calendar'),manage:tr('Editar contas','Edit accounts'),add:tr('+ Adicionar conta','+ Add account')
  })) {
    const button=document.getElementById(key)
    button.textContent=label
    button.onclick=()=>sidebar.panel(key)
    button.setAttribute('aria-current',mode===key)
  }
  document.querySelector('#back').textContent=tr('Voltar','Back')
}
function closePanel(){sidebar.select(current)}
document.querySelector('#back').onclick=closePanel
document.addEventListener('keydown',e=>{if(mode && e.key==='Escape') closePanel()})
function accountForm(account) {
  const form=element('form','')
  const input=element('input','',form)
  input.value=account?.name||''
  input.placeholder=tr('Nome da conta','Account name')
  input.setAttribute('aria-label',input.placeholder)
  input.required=true
  input.maxLength=60
  const button=element('button',account?tr('Salvar','Save'):tr('Adicionar','Add'),form)
  if(!account) button.className='primary'
  form.onsubmit=async e=>{
    e.preventDefault()
    button.disabled=true
    const saved=await sidebar.save(account?.id??null,input.value).catch(()=>false)
    statusText.textContent=saved?tr('Nome salvo.','Name saved.'):tr('Confira o nome e o limite de 12 contas.','Check the name and the 12-account limit.')
    button.disabled=false
  }
}
function renderAgenda() {
  content.replaceChildren()
  const events=[]
  for(const [index,a] of list.entries()) {
    const row=element('article','')
    const rows=agenda[a.id]
    element('span',a.name,row)
    const states={login:tr('Entre no Teams','Sign in'),empty:tr('Sem itens visíveis','No visible events'),unavailable:tr('Leitura indisponível','Unavailable')}
    element('div',Array.isArray(rows)?String(rows.length):states[rows]||tr('Buscando…','Loading…'),row)
    element('button',tr('Abrir','Open'),row).onclick=()=>sidebar.openCalendar(index)
    if(Array.isArray(rows)) for(const event of rows) events.push({...event,index})
  }
  events.sort((a,b)=>(a.start??Infinity)-(b.start??Infinity))
  element('button',tr('Atualizar agenda','Refresh calendar')).onclick=()=>sidebar.panel('calendar')
  let last=''
  const locale=pt?'pt-BR':'en'
  const clock=t=>new Date(t).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',hour12:false})
  for(const event of events) {
    const date=event.start===null?tr('Data não identificada','Date unavailable'):new Date(event.start).toLocaleDateString(locale,{weekday:'long',day:'numeric',month:'long'})
    if(last!==date) element('h2',date)
    last=date
    const row=element('article','')
    element('time',event.start===null?'—':clock(event.start),row)
    element('span',event.title||tr('Ocupado','Busy'),row)
    element('button',list[event.index].name,row).onclick=()=>sidebar.openCalendar(event.index)
  }
}
sidebar.onAgenda(data=>{agenda=data;if(mode==='calendar') renderAgenda()})
sidebar.onPanel(key=>{
  mode=key
  main.hidden=!key
  Array.from(nav.children).forEach((b,i)=>b.setAttribute("aria-current",!key && current===i))
  labels()
  content.replaceChildren()
  statusText.textContent=''
  main.scrollTop=0
  if(!key) return
  document.querySelector('h1').textContent=key==='calendar'?tr('Calendário unificado','Unified calendar'):document.getElementById(key).textContent.replace(/^\+ /,'')
  document.querySelector('p').textContent=key==='calendar'?
    tr('Compromissos visíveis nos calendários do Teams. Abra uma conta para conferir a agenda completa.','Events visible in Teams calendars. Open an account to check the full schedule.'):
    key==='manage'?tr('Renomeie os atalhos sem sair das contas.','Rename shortcuts and stay signed in.'):
    tr('Escolha um nome e entre no Teams na nova sessão.','Choose a name, then sign in to Teams in the new session.')
  if(key==='calendar') renderAgenda()
  else if(key==='manage') list.forEach(accountForm)
  else {accountForm();content.querySelector('input').focus()}
})
