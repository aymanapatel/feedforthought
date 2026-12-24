import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  headless: true,
  args: ['--disable-gpu', '--no-first-run'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:8787/')
  await page.waitForSelector('.feature')
  await page.evaluate(() => document.fonts.ready)
  const snap = async (name) => {
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    console.log(
      name,
      await page.title(),
      await page.locator('h1').first().innerText(),
      await page.locator('.date a').innerText(),
    )
    await page.screenshot({
      path: '/private/tmp/fft-' + name + '.png',
      animations: 'disabled',
      timeout: 8000,
    })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('article .engraving').count(), await page.locator('article').count())
  await snap('desktop')
  await page.locator('.row .story-art').first().click()
  await page.locator('dialog .engraving').waitFor()
  await page.screenshot({ path: '/private/tmp/fft-detail.png' })
  await page.keyboard.press('Escape')
  await page.locator('.feature .save').click()
  await page.getByTitle('Saved articles').click()
  await page.locator('.row .save').click()
  await page.getByText('Return to Latest').click()
  await page.locator('.art').click()
  await page.getByText('Read original').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Releases', exact: true }).click()
  await page.getByText('All categories', { exact: true }).first().click()
  await page.locator('.drop button').getByText('Databases', { exact: true }).click()
  await page.waitForSelector('.row')
  await page.locator('.row .byline a').first().click()
  await page.waitForSelector('.project-info')
  await page.locator('.companions .all').click()
  await page.getByPlaceholder('Find a project…').fill('Next.js')
  await page.locator('.projects a[href="/project/next-js"]').click()
  await page.locator('.companion[href="/project/react"]').waitFor()
  assert.equal(await page.getByText('Release radar').count(), 0)
  await page.screenshot({ path: '/private/tmp/fft-next.png' })
  await page.locator('.companion[href="/project/react"]').click()
  await page.locator('.companion[href="/project/next-js"]').waitFor()
  await page.locator('.companions .all').click()
  await page.getByPlaceholder('Find a project…').fill('AWS')
  await page.locator('.projects a[href="/project/aws-news"]').click()
  await page.locator('.companion[href="/project/gcp"]').waitFor()
  await page.locator('.companion[href="/project/azure"]').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: '/private/tmp/fft-aws.png' })
  await page.locator('.companion[href="/project/gcp"]').click()
  await page.locator('.project-info a[href="https://cloud.google.com/"]').waitFor()
  await page.locator('.companion[href="/project/azure"]').click()
  await page.locator('.project-info a[href="https://azure.microsoft.com/"]').waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('button.search').click()
  await page.getByPlaceholder('Topic, project, source or CVE…').fill('Rust')
  await page.getByRole('option', { name: 'Search all stories for “Rust”' }).waitFor()
  await page.keyboard.press('Enter')
  await page.waitForURL('**/topic/Rust')
  await page.waitForSelector('.row')
  await page.locator('.mast').click()
  await page.waitForSelector('.feature')
  for (const name of ['Encarta', 'Terminal', 'Newspaper']) {
    await page.locator('summary').first().click()
    await page.getByRole('button', { name, exact: true }).click()
    await page.waitForSelector('html[data-edition="' + name + '"]', { state: 'attached' })
    if (name !== 'Newspaper') await snap(name)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('mobile')
  await page.locator('.section-head').scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.section-head').offsetTop - 10))
  await page.screenshot({ path: '/private/tmp/fft-phone-list.png' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.locator('.more-nav summary').click()
  await page.getByRole('link', { name: 'Sources', exact: true }).click()
  await page.locator('.source').first().waitFor()
  assert.equal(await page.locator('.source').count(), 309)
  await snap('sources')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
