import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCommandResponse} from '../rms-discord-bridge/src/commands.js';
const read=(name)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('studio and stage route to distinct verified Discord voice rooms',()=>{
 const studio=buildCommandResponse('studio').embeds[0].description;
 const stage=buildCommandResponse('stage').embeds[0].description;
 assert.ok(studio.includes('FJSCXCK5tF'));
 assert.ok(studio.includes('1468103128279941272'));
 assert.ok(stage.includes('q9THymJDBe'));
 assert.ok(stage.includes('1435167634520932453'));
 assert.ok(!stage.includes('1468103128279941272'));
});
test('public studio booking preserves Studio checkout, Event inquiry hold, DAW, consent and access guidance',()=>{
 const html=read('site/booking.html');
 for(const val of ['studio-voice-guide','FJSCXCK5tF','q9THymJDBe','mix-minus','48 kHz','consent','verified payment','/checkout/studio','mailto:contact@rmsglobalpublishing.com?subject=Reset%20Live%20Event%20Production%20Inquiry'])assert.ok(html.includes(val),val);
 assert.doesNotMatch(html,/href="\/checkout\/events"/);
 assert.match(html,/An inquiry does not confirm a booking/);
 assert.ok(html.includes('written scope'));
 assert.ok(read('site/index.html').includes('data-event="studio_discord_click" href="https://discord.gg/FJSCXCK5tF"'));
});
