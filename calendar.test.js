const {test}=require('node:test')
const assert=require('node:assert/strict')
const {normalize}=require('./calendar')
test('calendar labels in Portuguese and English and missing date',()=>{
  for(const label of ['Reunião, 3 de janeiro de 2027, 15:30','Planning, January 3, 2027 3:30 PM']) {
    assert.equal(normalize({label,start:''}).start,new Date(2027,0,3,15,30).getTime())
  }
  assert.equal(normalize({label:'Planning 09:00 – 10:00',start:''}).start,null)
})
