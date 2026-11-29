import { register, dueTime } from "../hooks/register.mjs";
async function exercise(register,dueTime) {
  const checks=[];
  const check=(v,name)=>{if(!v)throw Error("FAIL "+name);checks.push(name);};
  const initial=new Date(2026,10,29,16,0,10).getTime();
  check(dueTime("16:01",initial)===new Date(2026,10,29,16,1).getTime(),"same-day");
  check(dueTime("15:00",initial)===new Date(2026,10,30,15,0).getTime(),"next-day");
  check(dueTime("09:00 30/11",initial)===new Date(2026,10,30,9,0).getTime(),"explicit date");
  for(const s of ["25:00","13:99","10:00 31/11","09:00 28/11"]) {
    let rejected=false;try{dueTime(s,initial);}catch{rejected=true;}check(rejected,"reject "+s);
  }
  let now=initial, sid="A", draft="original text\nsecond line", response="ok", sends=[], logs=[], timer;
  const handlers={};
  register((name,...args)=>{handlers[name]=args.at(-1);});
  const api={clock:{now:async()=>now,every:(_ms,fn)=>{timer=fn;return{cancel(){}};}},
    session:{id:async()=>sid},prompt:{read:async()=>({text:draft,cursor:draft.length}),submit:async arg=>{
      sends.push(arg);if(response==="throw")throw Error("transport uncertain");
      return response==="drop"?{drop:"Stopped by host"}:response==="unknown"?{}:response==="changed"?{text:"different text"}:{text:arg.text};
    }},
    ui:{resolve:()=>Object.fromEntries(["Box","Button","Input","Text"].map(x=>[x,p=>({type:x,...p})])),
      invalidate(){},log:x=>logs.push(x)}};
  const next=async()=>({});
  await handlers["session.start"](api,{},next);
  const draw=()=>handlers["ui.render"](api,{component:"AbovePrompt"},next);
  async function arm(time){let d=await draw();await d.children.find(x=>x.key==="schedule").onPress();
    d=await draw();await d.children.find(x=>x.key==="when").onSubmit(time);}
  async function flush(){for(let i=0;i<12;i++)await Promise.resolve();}
  const fire=async()=>{timer();await flush();};
  await arm("16:01"); check((await draw()).children.some(x=>x.key==="cancel"),"queue visible");
  await fire();check(sends.length===0,"not early");
  draft="new draft";now=new Date(2026,10,29,16,1).getTime();timer();timer();await flush();
  check(sends.length===1 && sends[0].text==="original text\nsecond line" && sends[0].asUser===true,"snapshot and single submission");
  check(logs.some(x=>x.includes("submitted")&&x.includes("session=A")),"provenance");
  await arm("16:02");await (await draw()).children.find(x=>x.key==="cancel").onPress();
  now=new Date(2026,10,29,16,2).getTime();await fire();check(sends.length===1,"cancel");
  await arm("16:03");response="drop";now=new Date(2026,10,29,16,3).getTime();await fire();await fire();
  check(sends.length===2 && (await draw()).children.some(x=>x.children?.[0]?.includes("Not sent")),"host drop held without retry");
  await (await draw()).children.find(x=>x.key==="cancel").onPress();
  await arm("16:04");response="throw";now=new Date(2026,10,29,16,4).getTime();await fire();await fire();
  check(sends.length===3 && (await draw()).children.some(x=>x.children?.[0]?.includes("No retry")),"ambiguous failure held");
  await (await draw()).children.find(x=>x.key==="cancel").onPress();
  await arm("16:05");sid="B";now=new Date(2026,10,29,16,5).getTime();await fire();
  check(sends.length===3,"session mismatch never submits");
  await arm("16:06");await handlers["session.end"](api,{},next);now=new Date(2026,10,29,16,6).getTime();await fire();
  check(sends.length===3,"session end clears waiting slot");
  await handlers["session.start"](api,{},next);
  now=new Date(2026,10,29,16,6).getTime();
  await arm("16:07");response="unknown";now=new Date(2026,10,29,16,7).getTime();await fire();await fire();
  check(sends.length===4 && (await draw()).children.some(x=>x.children?.[0]?.includes("Uncertain delivery")),"unknown result held without retry");
  await (await draw()).children.find(x=>x.key==="cancel").onPress();
  await arm("16:08");response="changed";now=new Date(2026,10,29,16,8).getTime();await fire();await fire();
  check(sends.length===5 && (await draw()).children.some(x=>x.children?.[0]?.includes("different text")),"rewritten result held without retry");
  check(!((await handlers["ui.render"](api,{component:"AbovePrompt",props:{hasSurvey:true}},next)).children),"yield band to survey");
  return checks;
}
console.log(await exercise(register,dueTime));
