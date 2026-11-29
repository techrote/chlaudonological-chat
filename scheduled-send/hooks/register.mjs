// Standalone ephemeral single-slot proof of concept.
let slot=null, menu=false, notice="", capturing=false, generation=0;

export function dueTime(value, now) {
  const m=/^(\d{2}):(\d{2})(?:\s+(\d{2})\/(\d{2}))?$/.exec(value.trim());
  if (!m || +m[1]>23 || +m[2]>59) throw Error("Use HH:mm or HH:mm DD/MM");
  const d=new Date(now);
  if (m[3]) {
    d.setMonth(+m[4]-1,+m[3]);
    if (d.getMonth()!==+m[4]-1 || d.getDate()!==+m[3]) throw Error("Invalid date");
  }
  d.setHours(+m[1],+m[2],0,0);
  if (!m[3] && +d<=now) { d.setDate(d.getDate()+1); d.setHours(+m[1],+m[2],0,0); }
  if (d.getHours()!==+m[1] || d.getMinutes()!==+m[2]) throw Error("Invalid local time");
  if (+d<=now) throw Error("Date must be in the future (current year)");
  return +d;
}

function redraw($) { $.ui.invalidate("ui.render"); }

function log($,job,event,detail="") {
  $.ui.log("scheduled-send "+event+" | human draft | session="+job.session+
    " | due="+new Date(job.due).toISOString()+" | chars="+job.text.length+(detail?" | "+detail:""));
}

async function queue($,value) {
  if (slot || capturing) return;
  capturing=true;
  const epoch=generation;
  try {
    const due=dueTime(value,await $.clock.now());
    const session=await $.session.id();
    const draft=await $.prompt.read();
    if (!draft.text.trim()) throw Error("Write a plain-text message in the composer first");
    if (await $.session.id()!==session || generation!==epoch) throw Error("Session changed");
    // Copy only: avoid a non-atomic clear of a potentially changed draft.
    slot={text:draft.text,due,session,state:"waiting"};
    menu=false;
    notice="Draft copied; clear the composer manually. Sends once at/after due time.";
    log($,slot,"queued");
  } catch (error) {
    if (generation===epoch) notice=String(error.message??error);
  } finally { capturing=false; redraw($); }
}

async function tick($) {
  const job=slot;
  if (!job || job.state!=="waiting") return;
  try {
    const now=await $.clock.now();
    if (slot!==job || job.state!=="waiting" || now<job.due) return;
    job.state="submitting"; // Claim before awaiting; overlapping ticks cannot submit twice.
    redraw($);
    if (await $.session.id()!==job.session) {
      if (slot===job) { slot=null; notice="Discarded: original session changed."; log($,job,"discarded"); }
      return;
    }
    if (slot!==job) return;
    log($,job,"attempt");
    const result=await $.prompt.submit({text:job.text,asUser:true});
    if (slot!==job) return;
    if (result?.drop) {
      job.state="held"; notice="Not sent: "+result.drop; log($,job,"held",result.drop);
    } else if (result?.text===job.text) {
      slot=null; notice="Host reported submission; inspect the transcript."; log($,job,"submitted");
    } else if (typeof result?.text==="string") {
      job.state="held"; notice="Host reported different text; inspect the transcript. No retry."; log($,job,"uncertain","text changed");
    } else {
      job.state="held"; notice="Uncertain delivery; inspect the transcript. No retry."; log($,job,"uncertain");
    }
  } catch (error) {
    if (slot===job) {
      job.state="held"; notice="Not confirmed; inspect the transcript. No retry. "+String(error.message??error);
      log($,job,"uncertain");
    }
  } finally { redraw($); }
}

export function register(on) {
  on("session.start",async ($,e,next)=>{
    $.clock.every(1000,()=>{void tick($);});
    return next(e);
  });
  on("session.end",($,e,next)=>{
    generation++; slot=null; menu=false; notice="";
    return next(e);
  });
  on("ui.render",{component:"AbovePrompt"},async ($,e,next)=>{
    if (e.props?.hasSurvey) return next(e);
    const {Box,Button,Input,Text}=$.ui.resolve(e);
    const children=[];
    if (slot) {
      children.push(Text({children:[slot.state+" · "+new Date(slot.due).toISOString()]}));
      if (slot.state!=="submitting") children.push(Button({
        key:"cancel",label:"Cancel / dismiss",onPress:()=>{
          if (!slot || slot.state==="submitting") return;
          log($,slot,"dismissed"); slot=null; notice=""; redraw($);
        }
      }));
    } else children.push(Button({key:"schedule",label:menu?"Close schedule":"Schedule send…",
      onPress:()=>{menu=!menu; notice=""; redraw($);}
    }));
    if (menu && !slot) children.push(Input({key:"when",label:"Send at (local time)",
      placeholder:"HH:mm [DD/MM]",submitLabel:"Queue draft",onSubmit:value=>queue($,value)}));
    if (notice) children.push(Text({dimColor:true,children:[notice]}));
    return Box({flexDirection:"column",children});
  });
}
