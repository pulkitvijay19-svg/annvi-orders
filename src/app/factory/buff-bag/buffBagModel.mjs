export const grams=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?"—":Number(v).toFixed(3);
export const pct=(actual,expected)=>Number(expected)>0&&Number.isFinite(Number(actual))?(Number(actual)*100/Number(expected)).toFixed(2)+"%":"—";
export function bagState(b){
 if(b.status==="Active")return "Active";
 if(b.status!=="Removed")return "Review";
 if(b.recovery_date||Number(b.recovered_fine_gold)>0)return b.recovery_event_id?"Recovered":"Legacy";
 if(!b.removed_date)return "Review";
 return "Pending";
}
export function bagTotals(bags){
 const pending=bags.filter(b=>bagState(b)==="Pending"), recovered=bags.filter(b=>bagState(b)==="Recovered"), active=bags.filter(b=>bagState(b)==="Active");
 return {active,pending,recovered,expected:pending.reduce((s,b)=>s+Number(b.expected_fine_gold||0),0),actual:recovered.reduce((s,b)=>s+Number(b.recovered_fine_gold||0),0)};
}
export function checkRecovery(b,d,today){
 if(!b||bagState(b)!=="Pending")return "Select a removed bag awaiting recovery.";
 if(b.expected_fine_gold===null||!Number.isFinite(Number(b.expected_fine_gold))||Number(b.expected_fine_gold)<0||!Number.isFinite(Number(b.linked_expectation))||Math.abs(Number(b.expected_fine_gold)-Number(b.linked_expectation))>0.000001)return "Expected fine and linked loss records do not reconcile.";
 if(!/^\d+(\.\d{1,3})?$/.test(d.actual.trim())||Number(d.actual)>999999.999)return "Enter actual fine gold, zero or positive, up to 3 decimals.";
 if(!d.date||d.date<b.removed_date||d.date>today)return "Select a recovery date between bag removal and today.";
 if((Number(d.actual)===0||Number(d.actual)>Number(b.expected_fine_gold))&&!d.remarks.trim())return "Explain zero recovery or recovery above expected.";
 if(d.remarks.trim().length>500)return "Remarks may contain at most 500 characters.";
 if(!d.confirmed)return "Confirm physical receipt and final posting.";
 return "";
}
export function sourceOf(row){
 if(row.pre_polish_result_id)return "2C Polish";
 if((row.remarks||"").includes("Final Repair result "))return "Final Repair";
 if((row.remarks||"").includes("Internal Repair | Buff result "))return "Buff internal repair";
 return "Buff";
}
export const matches=(b,q,status)=>(status==="All"||bagState(b)===status)&&(!q.trim()||String(b.bag_no||"").toLowerCase().includes(q.trim().toLowerCase()));
export const fmtDate=v=>{if(!v)return "—";const parts=v.slice(0,10).split("-");return parts.length===3?parts.reverse().join("-"):v};
