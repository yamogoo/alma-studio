import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({viewport:{width:1320,height:860}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(10000)
  await page.goto(new URL('../../../reports/token-map/index.html',import.meta.url).href)
  const text = selector=>page.locator(selector).first().innerText()
  await page.waitForSelector('.flow')
  await page.click('[data-view="recipes"]')
  await page.selectOption('[data-choice="size"]','md')
  const height = 'component/default/control/button/size/md/height'
  assert.match(await text('article table'), /button\/size\/lg\/radius/)
  await page.locator('article table [data-token="'+height+'"]').first().click()
  assert.match(await text('#detail .tree'),/control\/size\/md\/height/)
  assert.match(await text('#detail .tree'),/sizing\/7\b/)
  await page.selectOption('[data-axis="density"]','compact')
  assert.match(await text('#detail .tree'),/sizing\/6\b/)
  await page.fill('#search','--alma-sizing-button-md-height')
  assert.equal(await page.locator('#hits [data-token]').first().getAttribute('data-token'),height)
  await page.click('[data-view="recipes"]')
  await page.click('.side [data-recipe="Input"]')
  await page.selectOption('[data-choice="validation"]','invalid')
  const enabled=await text('article table:first-of-type')
  await page.selectOption('[data-choice="state"]','disabled')
  assert.notEqual(await text('article table:first-of-type'),enabled)
  await page.click('[data-view="overview"]')
  for (let i=0;i<await page.locator('#profile option').count();i++) {
    if (i) await page.selectOption('#profile',String(i))
    await page.waitForSelector('.flow')
    console.log(await text('.metrics'))
    await page.locator('main [data-token]').first().click()
    await page.waitForSelector('#detail .tree')
    await page.selectOption('[data-axis="appearance"]','dark')
    await page.setViewportSize({width:390,height:840})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.click('[data-view="overview"]')
  }
  await page.click('[data-view="guide"]')
  await page.click('[data-recipe="Button"]')
  await page.waitForSelector('[data-choice="size"]')
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download')])
  assert.equal(download.suggestedFilename(),'alma-system.json')
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
