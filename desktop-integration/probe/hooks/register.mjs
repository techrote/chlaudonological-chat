// Disposable native API characterization, not the scheduled-send plugin or broker.
const marker="CHLAUDO-DESKTOP-PROBE";
const message="["+marker+" external test] Reply only with "+marker+". Do not use tools.";
const url="http://127.0.0.1:18787/probe";
let active=null, status="No probe armed.";

function show($,text) {
  status=text;
  $.ui.log(marker+" "+text);
  $.ui.invalidate("ui.render");
}
function finish($,job,text) {
  if (active!==job) return;
  job.timer?.cancel();
  active=null;
  show($,text);
}
function cancel($) {
  if (!active || active.handedOff) return;
  finish($,active,"Cancelled locally; no later submission.");
}
async function sameSession($,job) {
  const id=await $.session.id();
  return active===job && id===job.session;
}
async function poll($,job) {
  if (active!==job || job.running) return;
  job.running=true;
  try {
    if (!await sameSession($,job)) { finish($,job,"Session changed; stopped."); return; }
    const result=await $.http.fetch(url,{method:"GET",timeoutMs:2500});
    if (active!==job) return;
    if (!result.ok || result.text!==marker) {
      finish($,job,"HTTP unexpected result: "+result.status+"; stopped."); return;
    }
    job.count++;
    show($,"HTTP sample "+job.count+"/3: "+result.status+" marker matched");
    if (job.count===3) finish($,job,"HTTP poll complete: three matching replies.");
  } catch (error) {
    finish($,job,"HTTP probe failed: "+String(error.message??error));
  } finally { job.running=false; }
}
async function submit($,job) {
  if (active!==job || job.handedOff) return;
  try {
    if (!await sameSession($,job)) { finish($,job,"Session changed; stopped."); return; }
    job.handedOff=true;
    show($,"One native submit attempt; waiting for host. Use native Stop if needed.");
    // External provenance; no asUser, no permission changes, no retry.
    const result=await $.prompt.submit({text:message});
    if (result?.drop) finish($,job,"Host drop: "+result.drop);
    else if (result?.text===message) finish($,job,"Host reported matching submission; inspect transcript and origin.");
    else finish($,job,"Submission uncertain or rewritten; inspect transcript. No retry.");
  } catch (error) {
    finish($,job,"Submission not confirmed: "+String(error.message??error)+"; no retry.");
  }
}
async function launch($,kind) {
  if (active) return;
  const job={session:null,timer:null,running:false,count:0,handedOff:false};
  active=job;
  try {
    job.session=await $.session.id();
    if (active!==job) return;
    if (kind==="identity") {
      const version=await $.session.version();
      finish($,job,"Session "+job.session+"; reported version "+JSON.stringify(version));
    } else if (kind==="fill") {
      const draft=await $.prompt.read();
      if (!await sameSession($,job)) { finish($,job,"Session changed; stopped."); return; }
      if (draft.text!=="") { finish($,job,"Composer not empty; no fill attempted."); return; }
      // Explicit click only; append rather than replace if the draft changes.
      const result=await $.prompt.fill({text:message,mode:"append"});
      finish($,job,"Fill isFilled="+String(result?.isFilled)+"; refusal="+String(result?.refusal??"none reported")+"; inspect composer; NOT submitted.");
    } else if (kind==="poll") {
      show($,"Armed three local HTTP samples, 2 s apart.");
      job.timer=$.clock.every(2000,()=>{void poll($,job);});
    } else if (kind==="submit") {
      show($,"Armed one fixed external marker, due in 15 s.");
      job.timer=$.clock.after(15000,()=>{void submit($,job);});
    }
  } catch (error) {
    finish($,job,"Probe failed: "+String(error.message??error));
  }
}
export function register(on) {
  on("session.start",($,e,next)=>{
    $.ui.log(marker+" loaded; surface="+String(e.surface??"unknown"));
    return next(e);
  });
  on("session.end",($,e,next)=>{
    active?.timer?.cancel();
    active=null; status="Session ended; nothing armed.";
    $.ui.log(marker+" session.end: "+String(e.reason));
    return next(e);
  });
  on("prompt.submit",($,e,next)=>{
    if (typeof e.text==="string" && e.text.includes(marker)) {
      $.ui.log(marker+" prompt event origin="+String(e.origin?.kind??"unknown")+" name="+String(e.origin?.name??""));
    }
    return next(e);
  });
  on("turn.start",($,e,next)=>{
    if (e.agentId===undefined) $.ui.log(marker+" main turn.start id="+e.turnId);
    return next(e);
  });
  on("turn.complete",($,e,next)=>{
    if (e.agentId===undefined) $.ui.log(marker+" main turn.complete id="+e.turnId+" reason="+String(e.reason));
    return next(e);
  });
  on("ui.render",{component:"AbovePrompt"},($,e,next)=>{
    if (e.props?.hasSurvey) return next(e);
    const {Box,Button,Text}=$.ui.resolve(e);
    const children=[Text({children:["Desktop probe | host working="+String(e.props?.isWorking??"unknown")+" | "+status]})];
    if (active) {
      if (!active.handedOff) children.push(Button({key:"cancel",label:"Cancel probe",onPress:()=>cancel($)}));
    } else {
      for (const [kind,label] of [["identity","Identity"],["poll","Poll localhost ×3"],["fill","Fill empty composer"],["submit","Submit marker +15 s"]]) {
        children.push(Button({key:kind,label,onPress:()=>{void launch($,kind);}}));
      }
    }
    return Box({flexDirection:"column",children});
  });
}
