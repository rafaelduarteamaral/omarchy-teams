const {test} = require('node:test')
const assert = require('node:assert/strict')
const {parse} = require('./theme')

test('quoted colors, bare values, shell override and square corners',()=>{
  const t=parse('background = "#141414"\nforeground = #eeeeee\naccent = \'#facade\' # highlight',
    '[font]\nbase-size = 12\n[font]\nbase-size = 11','Mono',0)
  assert.equal(t.bg,'#141414')
  assert.equal(t.fg,'#eeeeee')
  assert.equal(t.accent,'#facade')
  assert.equal(t.ink,'#000000')
  assert.equal(t.size,11)
  assert.equal(t.radius,0)
  assert.equal(t.light,false)
})
test('light theme and invalid colors',()=>{
  const t=parse('background="#ffffff"\naccent="#000099"\nforeground="bad"','','Mono',8)
  assert.equal(t.light,true)
  assert.equal(t.ink,'#ffffff')
  assert.equal(t.fg,'#191919')
  assert.equal(t.radius,8)
})
