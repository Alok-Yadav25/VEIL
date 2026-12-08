import {test,expect} from '@playwright/test';
import path from 'node:path';
const carrier=path.resolve('tests/fixtures/test_carrier.png');
const password='Local browser test passphrase!';
async function loadCarrier(page:any,extract=false){
 await page.locator('input[type=file]').first().setInputFiles(carrier);
 await page.getByRole('button',{name:extract?'Inspect & Extract ↗':'Configure Payload ↗',exact:true}).click();
}
test('active Studio encodes, downloads, extracts and preserves extraction mode on reload',async({page},info)=>{
 await page.goto('/studio');await loadCarrier(page);
 await page.getByPlaceholder('Enter the confidential message to conceal inside the image pixels...').fill('Verified browser workflow ✓');
 await page.getByPlaceholder('Passphrase...', {exact:true}).fill(password);
 await page.getByPlaceholder('Confirm passphrase...', {exact:true}).fill(password);
 await page.getByRole('button',{name:'Encrypt & Embed Payload',exact:true}).click();
 await expect(page.getByText('Embedding Completed',{exact:true})).toBeVisible();
 const downloadPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download Encoded Image',exact:true}).click();
 const file=info.outputPath('encoded.png');await(await downloadPromise).saveAs(file);
 await page.goto('/extract');await page.reload();
 await page.locator('input[type=file]').first().setInputFiles(file);
 await page.getByRole('button',{name:'Inspect & Extract ↗',exact:true}).click();
 await page.getByPlaceholder('Enter secret passphrase used during embedding...').fill(password);
 await page.getByRole('button',{name:'Extract Hidden Message',exact:true}).click();
 await expect(page.getByText('Verified browser workflow ✓',{exact:true})).toBeVisible();
 const history=await page.request.get('/api/v1/history');const text=await history.text();
 expect(text).not.toContain(password);expect(text).not.toContain('Verified browser workflow');
});
test('workspaces render at desktop and mobile sizes without script errors',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const view of ['','studio','security','history','sharding','provenance','bitplane','settings']){
  await page.goto('/'+view);await expect(page.getByRole('status').filter({hasText:'Loading workspace...'})).toHaveCount(0);
  await expect(page.locator('main')).toBeVisible();
 }
 await page.setViewportSize({width:390,height:844});await page.goto('/studio');
 await page.screenshot({path:info.outputPath('studio-mobile.png'),fullPage:true});
 expect(errors).toEqual([]);
});
