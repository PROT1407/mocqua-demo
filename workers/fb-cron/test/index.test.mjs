import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { targetFor, dispatchScheduled } from '../src/index.js';

const cases = [
 ['45 0,3 * * *','00:45','draft','morning'],
 ['30 1,4 * * *','01:30','post','morning'],
 ['45 0,3 * * *','03:45','draft','noon'],
 ['30 1,4 * * *','04:30','post','noon'],
 ['15 12 * * *','12:15','draft','evening'],
 ['0 13 * * *','13:00','post','evening'],
];
const event = ([cron,time]) => ({cron,scheduledTime:Date.parse('2027-01-01T'+time+':00Z')});

test('sáu khung giờ được chuyển thành đúng yêu cầu GitHub',async()=>{
 for(const c of cases){
   const calls=[];
   const r=await dispatchScheduled(event(c),{GH_DISPATCH_TOKEN:'fake'},{
     fetchImpl:async(url,opts)=>{calls.push({url,...opts});return Response.json({workflow_run_id:123});}
   });
   assert.equal(calls.length,1);
   assert.equal(calls[0].url,'https://api.github.com/repos/PROT1407/mocqua-demo/actions/workflows/fb-autopost.yml/dispatches');
   assert.deepEqual(JSON.parse(calls[0].body),{ref:'main',inputs:{mode:c[2],slot:c[3],target_date:'2027-01-01',dry_run:false},return_run_details:true});
   assert.equal(r.runId,123);
 }
});

test('chạy thử chỉ kích hoạt chế độ kiểm tra',async()=>{
 await dispatchScheduled(event(cases[5]),{GH_DISPATCH_TOKEN:'fake'},{
   dryRun:true,
   fetchImpl:async(_url,opts)=>{
     assert.equal(JSON.parse(opts.body).inputs.mode,'check');
     return new Response(null,{status:204});
   }
 });
});

test('chỉ thử lại một lần khi GitHub lỗi 5xx',async()=>{
 for(const [status,expected] of [[503,2],[401,1],[403,1]]){
   let n=0;
   await assert.rejects(dispatchScheduled(event(cases[0]),{GH_DISPATCH_TOKEN:'fake'},{
     fetchImpl:async()=>{n++;return new Response('',{status});},wait:async()=>{}
   }),new RegExp('HTTP '+status));
   assert.equal(n,expected);
 }
});

test('từ chối lịch lạ hoặc thiếu token',async()=>{
 assert.throws(()=>targetFor({cron:'* * * * *',scheduledTime:Date.now()}));
 assert.throws(()=>targetFor({cron:'45 0,3 * * *',scheduledTime:Date.parse('2027-01-01T02:45:00Z')}));
 await assert.rejects(dispatchScheduled(event(cases[0]),{},{}));
 assert.equal(typeof worker.scheduled,'function');
});
