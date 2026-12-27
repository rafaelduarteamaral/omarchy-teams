const test=require('node:test')
const assert=require('node:assert/strict')
const activity=require('./activity')
test('title, localized badge, unknown and empty states',()=>{
  global.document={title:'(18) Teams',querySelector:()=>null}
  assert.equal(activity(),'18')
  document.title='Teams'
  assert.equal(activity(),null)
  const nav={querySelector:()=>null,getAttribute:()=> 'Atividade, 3 novas'}
  document.querySelector=()=>nav
  assert.equal(activity(),'3')
  nav.getAttribute=()=> 'Activity'
  assert.equal(activity(),'0')
  nav.querySelector=()=>({textContent:'99+'})
  assert.equal(activity(),'99+')
  nav.querySelector=()=>({textContent:'<img src="x">'})
  assert.equal(activity(),'•')
})
test('chat badge is independent of general notifications',()=>{
  const chat=require('./chat')
  global.document={title:'(3) Teams',querySelector:selector=>selector.includes('app-bar-chat')?{querySelector:()=>({textContent:'7'}),getAttribute:()=>null}:null}
  assert.equal(chat(),'7')
  assert.equal(activity(),'3')
})
