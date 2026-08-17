const STORAGE_KEY="myGrowthApp_v2";
const defaultData={
 profile:{name:"Rajjak",age:22},
 settings:{dark:true,animations:true},
 challenge:{startDate:"2026-08-05",duration:90,status:"active",daily:{}},
 tasks:[
  {id:"t1",title:"Wake Up",time:"07:00",icon:"☀️",category:"morning",active:true},
  {id:"t2",title:"Exercise",time:"07:15",icon:"🏃",category:"morning",active:true},
  {id:"t3",title:"Breakfast",time:"08:00",icon:"☕",category:"morning",active:true},
  {id:"t4",title:"Study",time:"10:00",icon:"📖",category:"morning",active:true},
  {id:"t5",title:"Lunch",time:"13:00",icon:"🍚",category:"afternoon",active:true},
  {id:"t6",title:"English Practice",time:"16:00",icon:"💬",category:"afternoon",active:true},
  {id:"t7",title:"Cybersecurity",time:"19:00",icon:"🛡️",category:"evening",active:true},
  {id:"t8",title:"Journal",time:"22:30",icon:"📓",category:"night",active:true},
  {id:"t9",title:"Sleep",time:"23:00",icon:"🌙",category:"night",active:true}
 ],
 completions:{},journals:[],
 goals:[
  {id:"g1",title:"Complete 90-Day Challenge",category:"Consistency",icon:"🎯",progress:14,deadline:"2026-11-02"},
  {id:"g2",title:"Improve English",category:"Learning",icon:"🇬🇧",progress:42,deadline:"2026-10-31"},
  {id:"g3",title:"Cybersecurity Learning",category:"Skills",icon:"🛡️",progress:28,deadline:"2026-12-31"}
 ]
};

let data=loadData(),currentPage="dashboard",routineFilter="all",analyticsRange=7,dragId=null,toastTimer;
let today=new Date(),todayISO=isoDate(today);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];

function deepMerge(base,extra){if(!extra||typeof extra!=="object")return base;for(const k of Object.keys(extra)){if(extra[k]&&typeof extra[k]==="object"&&!Array.isArray(extra[k])&&base[k]&&typeof base[k]==="object")base[k]=deepMerge(base[k],extra[k]);else base[k]=extra[k]}return base}
function loadData(){try{const s=JSON.parse(localStorage.getItem(STORAGE_KEY));return s?deepMerge(structuredClone(defaultData),s):structuredClone(defaultData)}catch{return structuredClone(defaultData)}}
function saveData(){localStorage.setItem(STORAGE_KEY,JSON.stringify(data))}
function uid(p="id"){return p+"_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,7)}
function isoDate(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function parseDate(s){return new Date(`${s}T00:00:00`)}
function addDays(s,n){const d=parseDate(s);d.setDate(d.getDate()+n);return isoDate(d)}
function fmtDate(s,o={day:"numeric",month:"short",year:"numeric"}){return parseDate(s).toLocaleDateString(undefined,o)}
function clamp(n,a=0,b=100){return Math.max(a,Math.min(b,n))}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}
function formatTime(t){let[h,m]=t.split(":").map(Number);let ap=h>=12?"PM":"AM",hh=h%12||12;return `${String(hh).padStart(2,"0")}:${String(m).padStart(2,"0")} ${ap}`}
function catLabel(s){return s[0].toUpperCase()+s.slice(1)}

function getCompletedIds(date=todayISO){return data.completions[date]||[]}
function isDone(id,date=todayISO){return getCompletedIds(date).includes(id)}
function taskStats(date=todayISO){const active=data.tasks.filter(t=>t.active),done=getCompletedIds(date).filter(id=>active.some(t=>t.id===id)).length;return{total:active.length,done,rate:active.length?Math.round(done/active.length*100):0}}
function dayScore(d=todayISO){return taskStats(d).rate}
function totalCompleted(){return Object.values(data.completions).reduce((a,b)=>a+b.length,0)}
function challengeDay(){return clamp(Math.floor((parseDate(todayISO)-parseDate(data.challenge.startDate))/86400000)+1,0,data.challenge.duration)}
function challengePercent(){return Math.round(challengeDay()/data.challenge.duration*100)}
function streaks(){let best=0,current=0,run=0;for(let i=0;i<data.challenge.duration;i++){const d=addDays(data.challenge.startDate,i),complete=data.challenge.daily[d]==="complete"||(d<todayISO&&dayScore(d)===100);if(complete){run++;best=Math.max(best,run)}else run=0}for(let i=0;i<=data.challenge.duration;i++){const d=addDays(todayISO,-i);if(data.challenge.daily[d]==="complete"||dayScore(d)===100)current++;else break}return{best,current}}

function init(){
 applySettings();bindNavigation();bindActions();$("#journalDate").value=todayISO;$("#historyDate").value=todayISO;
 prepareDayHistory();renderAll();selectHistoryDate(todayISO);
 window.addEventListener("resize",()=>{drawWeeklyChart();if(currentPage==="analytics")drawAnalytics()});
 setInterval(checkForNewDay,30000);
}

function prepareDayHistory(){
  if(!data.taskHistory)data.taskHistory={};
  if(!data.dayNotes)data.dayNotes={};
  // Snapshot every completed calendar day in the challenge.
  const start=parseDate(data.challenge.startDate), end=parseDate(todayISO);
  for(let d=new Date(start); d<end; d.setDate(d.getDate()+1)){
    const iso=isoDate(d);
    if(!data.taskHistory[iso]) snapshotDay(iso);
  }
  snapshotDay(todayISO);
  saveData();
}
function snapshotDay(date){
  if(!data.taskHistory)data.taskHistory={};
  const ids=data.completions[date]||[];
  data.taskHistory[date]=data.tasks.filter(t=>t.active).map(t=>({
    id:t.id,title:t.title,time:t.time,icon:t.icon,category:t.category,done:ids.includes(t.id)
  }));
}
function checkForNewDay(){
  const now=new Date(),newISO=isoDate(now);
  if(newISO!==todayISO){
    snapshotDay(todayISO);
    today=now;todayISO=newISO;
    $("#journalDate").value=todayISO;
    $("#historyDate").value=todayISO;
    prepareDayHistory();
    renderAll();
    selectHistoryDate(todayISO);
    showToast("🌙 New day started — Day "+challengeDay());
  }
}
function selectHistoryDate(date){
  const start=parseDate(data.challenge.startDate), selected=parseDate(date);
  if(selected<start || selected>parseDate(todayISO)) return;
  $("#historyDate").value=date;
  renderDayHistory(date);
}
function renderDayHistory(date){
  if(!date)return;
  const tasks=(data.taskHistory?.[date]||[]).length ? data.taskHistory[date] : data.tasks.filter(t=>t.active).map(t=>({
    id:t.id,title:t.title,time:t.time,icon:t.icon,category:t.category,done:isDone(t.id,date)
  }));
  const done=tasks.filter(t=>t.done).length,total=tasks.length,rate=total?Math.round(done/total*100):0;
  const challengeStatus=data.challenge.daily?.[date]||"";
  const statusText=challengeStatus==="complete"?"🔥 Challenge complete":challengeStatus==="missed"?"❌ Challenge missed":date===todayISO?"🟡 Today":"⚪ Not marked";
  $("#dayHistory").innerHTML=`
    <div class="history-summary">
      <div class="history-stat"><span>DATE</span><b>${fmtDate(date,{weekday:"short",day:"numeric",month:"short"})}</b></div>
      <div class="history-stat"><span>TASKS</span><b>${done}/${total}</b></div>
      <div class="history-stat"><span>PROGRESS</span><b>${rate}%</b></div>
    </div>
    <p class="muted">${statusText}</p>
    <div class="history-task-list">
      ${tasks.length?tasks.map(t=>`<div class="history-task ${t.done?"done":"missed"}">
        <span>${t.icon}</span><div><b>${esc(t.title)}</b><small class="muted"> · ${formatTime(t.time)}</small></div>
        <span class="status">${t.done?"✓ DONE":"✕ MISSED"}</span>
      </div>`).join(""):`<div class="history-empty">No tasks were recorded for this day.</div>`}
    </div>`;
  $("#dayNote").value=data.dayNotes?.[date]||"";
}
function saveDayNote(){
  const date=$("#historyDate").value||todayISO;
  if(!data.dayNotes)data.dayNotes={};
  data.dayNotes[date]=$("#dayNote").value.trim();
  saveData();showToast("Day note saved");
}

function bindNavigation(){
 $$("[data-page]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
 $("#menuBtn").onclick=()=>{$("#sidebar").classList.add("open");$("#overlay").classList.add("show")};
 $("#overlay").onclick=closeMenu;
}
function closeMenu(){$("#sidebar").classList.remove("open");$("#overlay").classList.remove("show")}
function navigate(page){
 currentPage=page;
 $$(".page").forEach(p=>p.classList.remove("active-page"));
 $(`#page-${page}`)?.classList.add("active-page");
 $$(".nav-item,.bottom-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 const titles={dashboard:`Good morning, ${data.profile.name} 👋`,routine:"Today's routine",challenge:"90-Day Challenge",analytics:"Your analytics",journal:"Daily journal",goals:"Your goals",achievements:"Your achievements",settings:"Settings"};
 $("#pageTitle").textContent=titles[page]||"My Growth";closeMenu();window.scrollTo({top:0,behavior:"smooth"});if(page==="analytics")setTimeout(drawAnalytics,50)
}

function bindActions(){
 $("#historyDate").onchange=()=>selectHistoryDate($("#historyDate").value);
 $("#historyPrev").onclick=()=>{const d=$("#historyDate").value||todayISO;selectHistoryDate(addDays(d,-1))};
 $("#historyNext").onclick=()=>{const d=$("#historyDate").value||todayISO;selectHistoryDate(addDays(d,1))};
 $("#saveDayNote").onclick=saveDayNote;

 $("#quickAddBtn").onclick=openQuickAdd;$("#bottomAdd").onclick=openQuickAdd;$("#addTaskBtn").onclick=openTaskModal;$("#addGoalBtn").onclick=openGoalModal;
 $("#saveJournalBtn").onclick=saveJournal;$("#saveJournalTop").onclick=saveJournal;
 $("#challengeCompleteBtn").onclick=()=>setChallengeToday("complete");$("#challengeMissBtn").onclick=()=>setChallengeToday("missed");$("#resetChallengeBtn").onclick=resetChallenge;
 $("#themeBtn").onclick=toggleTheme;$("#saveProfileBtn").onclick=saveProfile;$("#darkToggle").onclick=toggleTheme;
 $("#animationToggle").onclick=()=>{data.settings.animations=!data.settings.animations;saveData();applySettings();showToast("Animation setting updated")};
 $("#exportBtn").onclick=exportData;$("#importBtn").onclick=()=>$("#importFile").click();$("#importFile").onchange=importData;$("#clearDataBtn").onclick=clearData;
 $("#journalDate").onchange=renderJournal;
 $$(".mood-row button").forEach(b=>b.onclick=()=>{$$(".mood-row button").forEach(x=>x.classList.remove("active"));b.classList.add("active")});
 $$(".segmented:not(.filters) button").forEach(b=>b.onclick=()=>{$$(".segmented:not(.filters) button").forEach(x=>x.classList.remove("active"));b.classList.add("active");analyticsRange=+b.dataset.range;drawAnalytics()});
 $$(".filter-btn").forEach(b=>b.onclick=()=>{$$(".filter-btn").forEach(x=>x.classList.remove("active"));b.classList.add("active");routineFilter=b.dataset.filter;renderRoutine()});
}

function applySettings(){
 document.body.classList.toggle("light",!data.settings.dark);document.body.classList.toggle("no-motion",!data.settings.animations);
 $("#darkToggle")?.classList.toggle("active",data.settings.dark);$("#animationToggle")?.classList.toggle("active",data.settings.animations);$("#themeBtn").textContent=data.settings.dark?"☼":"☾";
}
function toggleTheme(){data.settings.dark=!data.settings.dark;saveData();applySettings();showToast("Theme updated")}

function renderAll(){
 $("#todayLabel").textContent=today.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
 $("#profileNameMini").textContent=data.profile.name;$("#avatarMini").textContent=(data.profile.name[0]||"R").toUpperCase();$("#avatarTop").textContent=(data.profile.name[0]||"R").toUpperCase();
 $("#levelMini").textContent=Math.max(1,Math.floor(totalCompleted()/20)+1);$("#sideStreak").textContent=streaks().current;
 renderDashboard();renderRoutine();renderChallenge();renderAnalyticsStats();renderJournal();renderGoals();renderAchievements();renderSettings();
}

function toggleTask(id){
 const s=new Set(getCompletedIds());s.has(id)?s.delete(id):s.add(id);data.completions[todayISO]=[...s];snapshotDay(todayISO);saveData();renderAll();selectHistoryDate(todayISO);showToast(s.has(id)?"Task completed ✓":"Task unchecked")
}
function renderDashboard(){
 const st=taskStats(),p=st.rate;
 $("#dashPercent").textContent=p+"%";$("#dashDone").textContent=st.done;$("#dashTotal").textContent=st.total;$("#dashStreak").textContent=streaks().current;$("#dashLevel").textContent=Math.max(1,Math.floor(totalCompleted()/20)+1);
 $("#dashRing").style.background=`radial-gradient(circle at center,var(--panel) 56%,transparent 57%),conic-gradient(var(--accent) ${p*3.6}deg,var(--accent2) ${p*3.6}deg,rgba(255,255,255,.06) 0deg)`;
 renderTodayTasks();drawWeeklyChart()
}
function renderTodayTasks(){
 const box=$("#todayTasks"),tasks=data.tasks.filter(t=>t.active).sort((a,b)=>a.time.localeCompare(b.time));
 box.innerHTML=tasks.map(t=>`<div class="task-row ${isDone(t.id)?"completed":""}"><button class="task-check" data-task="${t.id}">${isDone(t.id)?"✓":""}</button><div class="task-icon">${t.icon}</div><div class="task-info"><h4>${esc(t.title)}</h4><span>${formatTime(t.time)}</span></div><div class="task-category">${catLabel(t.category)}</div></div>`).join("");
 $$("#todayTasks [data-task]").forEach(b=>b.onclick=()=>toggleTask(b.dataset.task))
}

function renderRoutine(){
 const box=$("#routineList");let tasks=data.tasks.filter(t=>t.active&& (routineFilter==="all"||t.category===routineFilter));
 tasks.sort((a,b)=>a.time.localeCompare(b.time));
 box.innerHTML=tasks.map(t=>`<div class="routine-card ${isDone(t.id)?"completed":""}" draggable="true" data-id="${t.id}">
 <div class="routine-time">${formatTime(t.time)}</div><div class="routine-icon">${t.icon}</div><div class="routine-content"><h3>${esc(t.title)}</h3><span>${catLabel(t.category)}</span></div>
 <button class="small-btn edit-task" data-edit="${t.id}">Edit</button><button class="small-btn delete-task" data-delete="${t.id}">Delete</button><button class="routine-check" data-task="${t.id}">${isDone(t.id)?"✓":"Complete"}</button></div>`).join("");
 $$("#routineList [data-task]").forEach(b=>b.onclick=()=>toggleTask(b.dataset.task));
 $$("#routineList [data-edit]").forEach(b=>b.onclick=()=>editTask(b.dataset.edit));
 $$("#routineList [data-delete]").forEach(b=>b.onclick=()=>deleteTask(b.dataset.delete));
 $$("#routineList .routine-card").forEach(card=>{card.ondragstart=()=>{dragId=card.dataset.id;card.classList.add("dragging")};card.ondragend=()=>card.classList.remove("dragging");card.ondragover=e=>e.preventDefault();card.ondrop=e=>{e.preventDefault();if(!dragId||dragId===card.dataset.id)return;reorderTasks(dragId,card.dataset.id)}});
}

function reorderTasks(fromId,toId){
 const a=data.tasks.findIndex(t=>t.id===fromId),b=data.tasks.findIndex(t=>t.id===toId);if(a<0||b<0)return;const [item]=data.tasks.splice(a,1);data.tasks.splice(b,0,item);saveData();renderRoutine();showToast("Routine order updated")
}
function deleteTask(id){if(!confirm("Delete this task?"))return;data.tasks=data.tasks.filter(t=>t.id!==id);Object.keys(data.completions).forEach(d=>data.completions[d]=data.completions[d].filter(x=>x!==id));snapshotDay(todayISO);saveData();renderAll();selectHistoryDate(todayISO);showToast("Task deleted")}
function editTask(id){
 const t=data.tasks.find(x=>x.id===id);if(!t)return;
 openModal(`<h3>Edit task</h3><div class="form-row"><label>Task name</label><input id="mTaskName" value="${esc(t.title)}"></div><div class="form-row"><label>Time</label><input id="mTaskTime" type="time" value="${t.time}"></div><div class="form-row"><label>Category</label><select id="mTaskCategory"><option ${t.category==="morning"?"selected":""} value="morning">Morning</option><option ${t.category==="afternoon"?"selected":""} value="afternoon">Afternoon</option><option ${t.category==="evening"?"selected":""} value="evening">Evening</option><option ${t.category==="night"?"selected":""} value="night">Night</option></select></div><div class="form-row"><label>Icon</label><input id="mTaskIcon" value="${esc(t.icon)}"></div><div class="button-row"><button class="ghost-btn" id="cancelModal">Cancel</button><button class="primary-btn" id="saveTaskModal">Save changes</button></div>`);
 $("#cancelModal").onclick=closeModal;$("#saveTaskModal").onclick=()=>{const name=$("#mTaskName").value.trim();if(!name)return showToast("Enter a task name");Object.assign(t,{title:name,time:$("#mTaskTime").value||"07:00",category:$("#mTaskCategory").value,icon:$("#mTaskIcon").value||"✦"});snapshotDay(todayISO);saveData();closeModal();renderAll();selectHistoryDate(todayISO);showToast("Task updated")}
}

function renderChallenge(){
 const d=challengeDay(),p=challengePercent(),st=streaks();$("#challengeDay").textContent=d;$("#challengePercent").textContent=p+"%";$("#challengeProgressText").textContent=p+"%";$("#challengeProgress").style.width=p+"%";$("#challengeStart").textContent=fmtDate(data.challenge.startDate);$("#currentStreak").textContent=st.current;$("#bestStreak").textContent=st.best;
 $("#challengeGrid").innerHTML=Array.from({length:data.challenge.duration},(_,i)=>{const iso=addDays(data.challenge.startDate,i),status=data.challenge.daily[iso]||"",cls=status==="complete"?"complete":status==="missed"?"missed":iso===todayISO?"today":"";return `<button class="challenge-day ${cls}" data-history="${iso}" title="${fmtDate(iso)}"> ${i+1}</button>`}).join("");
 $$("#challengeGrid [data-history]").forEach(b=>b.onclick=()=>selectHistoryDate(b.dataset.history))
}
function setChallengeToday(status){data.challenge.daily[todayISO]=status;snapshotDay(todayISO);saveData();renderAll();selectHistoryDate(todayISO);showToast(status==="complete"?"Challenge day completed 🎯":"Day marked as missed")}
function resetChallenge(){if(!confirm("Restart your 90-day challenge from today?"))return;data.challenge={startDate:todayISO,duration:90,status:"active",daily:{}};data.taskHistory={};data.dayNotes={};prepareDayHistory();renderAll();showToast("Challenge restarted")}

function datesLast(n){return Array.from({length:n},(_,i)=>{const d=new Date(today);d.setDate(d.getDate()-n+1+i);return isoDate(d)})}
function renderAnalyticsStats(){
 const dates=datesLast(30),scores=dates.map(dayScore),avg=Math.round(scores.reduce((a,b)=>a+b,0)/scores.length),best=Math.max(...scores),idx=scores.indexOf(best),total=dates.reduce((a,d)=>a+taskStats(d).total,0),done=dates.reduce((a,d)=>a+taskStats(d).done,0);
 $("#avgScore").textContent=avg+"%";$("#totalCompleted").textContent=totalCompleted();$("#bestDay").textContent=best?fmtDate(dates[idx],{day:"numeric",month:"short"}):"—";$("#consistency").textContent=(total?Math.round(done/total*100):0)+"%";renderCategoryStats()
}
function chart(canvas,range){
 const ctx=canvas.getContext("2d"),r=canvas.getBoundingClientRect(),dpr=devicePixelRatio||1;canvas.width=r.width*dpr;canvas.height=r.height*dpr;ctx.scale(dpr,dpr);const w=r.width,h=r.height,pad=30,dates=datesLast(range),vals=dates.map(dayScore);ctx.clearRect(0,0,w,h);
 if(vals.length<1)return;ctx.beginPath();vals.forEach((v,i)=>{const x=pad+i*(w-pad*2)/Math.max(vals.length-1,1),y=h-pad-(v/100)*(h-pad*2);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.strokeStyle="#20d9ff";ctx.lineWidth=3;ctx.stroke();
 vals.forEach((v,i)=>{const x=pad+i*(w-pad*2)/Math.max(vals.length-1,1),y=h-pad-(v/100)*(h-pad*2);ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fillStyle="#20d9ff";ctx.fill();if(range<=7||i%5===0){ctx.fillStyle=getComputedStyle(document.body).getPropertyValue("--muted");ctx.font="9px Inter";ctx.textAlign="center";ctx.fillText(fmtDate(dates[i],{day:"numeric",month:"short"}),x,h-8)}})
}
function drawWeeklyChart(){const c=$("#weeklyChart");if(c)chart(c,7)}
function drawAnalytics(){const c=$("#analyticsChart");if(c)chart(c,analyticsRange)}
function renderCategoryStats(){const cats=[["📚","Study"],["🇬🇧","English"],["🏃","Exercise"],["🛡️","Cybersecurity"],["📖","Reading"],["📓","Journal"],["🌙","Sleep"]],base=dayScore(),adj=[4,-6,-12,7,-2,8,3];$("#categoryStats").innerHTML=cats.map((c,i)=>{const v=clamp(base+adj[i]);return `<div class="category-row"><div class="category-top"><span>${c[0]} ${c[1]}</span><b>${v}%</b></div><div class="category-bar"><i style="width:${v}%"></i></div></div>`}).join("")}

function renderJournal(){
 const date=$("#journalDate").value||todayISO,entry=data.journals.find(j=>j.date===date);
 if(entry)fillJournal(entry);else{$("#journalAchievement").value="";$("#journalProblem").value="";$("#journalTomorrow").value="";$$(".mood-row button").forEach(b=>b.classList.toggle("active",b.dataset.mood==="😊"))}
 $("#journalHistory").innerHTML=data.journals.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(j=>`<div class="journal-entry"><div class="journal-entry-head"><span><strong>${j.mood}</strong> ${fmtDate(j.date)}</span><span>${j.score||0}%</span></div><p>${esc(j.achievement||"No achievement note.")}</p></div>`).join("")||`<p class="muted">No journal entries yet.</p>`
}
function fillJournal(j){$("#journalDate").value=j.date;$("#journalAchievement").value=j.achievement||"";$("#journalProblem").value=j.problem||"";$("#journalTomorrow").value=j.tomorrow||"";$$(".mood-row button").forEach(b=>b.classList.toggle("active",b.dataset.mood===j.mood))}
function saveJournal(){const date=$("#journalDate").value||todayISO,entry={id:uid("j"),date,mood:$(".mood-row button.active")?.dataset.mood||"😊",achievement:$("#journalAchievement").value.trim(),problem:$("#journalProblem").value.trim(),tomorrow:$("#journalTomorrow").value.trim(),score:dayScore(date),createdAt:new Date().toISOString()},i=data.journals.findIndex(j=>j.date===date);i>=0?data.journals[i]=entry:data.journals.push(entry);saveData();renderJournal();showToast("Journal saved")}

function renderGoals(){$("#goalsGrid").innerHTML=data.goals.map(g=>`<div class="card goal-card"><div class="goal-icon">${g.icon}</div><h3>${esc(g.title)}</h3><p>${esc(g.category)}</p><div class="goal-progress"><div class="goal-progress-top"><span>Progress</span><b>${g.progress}%</b></div><div class="goal-track"><i style="width:${g.progress}%"></i></div></div><div class="goal-footer"><span>Due ${fmtDate(g.deadline,{day:"numeric",month:"short"})}</span><button class="small-btn" data-goal="${g.id}">Update</button></div></div>`).join("");$$("#goalsGrid [data-goal]").forEach(b=>b.onclick=()=>openGoalUpdate(b.dataset.goal))}
function openGoalUpdate(id){const g=data.goals.find(x=>x.id===id);openModal(`<h3>Update goal</h3><div class="form-row"><label>Progress: <b id="goalValue">${g.progress}%</b></label><input id="goalRange" type="range" min="0" max="100" value="${g.progress}"></div><div class="button-row"><button class="ghost-btn" id="cancelModal">Cancel</button><button class="primary-btn" id="saveGoalUpdate">Save</button></div>`);$("#cancelModal").onclick=closeModal;$("#goalRange").oninput=e=>$("#goalValue").textContent=e.target.value+"%";$("#saveGoalUpdate").onclick=()=>{g.progress=+$("#goalRange").value;saveData();closeModal();renderAll();showToast("Goal updated")}}
function renderAchievements(){const s=streaks(),c=totalCompleted(),d=challengeDay(),a=[["🌱","First Step","Complete your first task",c>=1],["🔥","7 Day Streak","Maintain a 7-day streak",s.best>=7],["⚡","30 Day Streak","Maintain a 30-day streak",s.best>=30],["💯","100 Tasks","Complete 100 tasks",c>=100],["🎯","Halfway","Reach day 45",d>=45],["🏆","90 Days","Complete the full challenge",d>=90],["📓","Journalist","Write 7 journal entries",data.journals.length>=7],["🚀","Level 5","Reach level 5",Math.floor(c/20)+1>=5]];$("#achievementGrid").innerHTML=a.map(x=>`<div class="card achievement-card ${x[3]?"":"locked"}"><div class="badge">${x[0]}</div><h3>${x[1]}</h3><p class="muted">${x[2]}</p><span class="eyebrow">${x[3]?"UNLOCKED ✓":"LOCKED"}</span></div>`).join("")}
function renderSettings(){$("#settingsName").value=data.profile.name;$("#settingsAge").value=data.profile.age}

function openQuickAdd(){openModal(`<h3>Quick add</h3><p class="muted">What would you like to add?</p><div class="button-row"><button class="primary-btn" id="quickTask">＋ Task</button><button class="primary-btn" id="quickGoal">◎ Goal</button><button class="primary-btn" id="quickJournal">✎ Journal</button></div>`);$("#quickTask").onclick=()=>{closeModal();openTaskModal()};$("#quickGoal").onclick=()=>{closeModal();openGoalModal()};$("#quickJournal").onclick=()=>{closeModal();navigate("journal")}}
function openTaskModal(){
 openModal(`<h3>Add a routine task</h3><div class="form-row"><label>Task name</label><input id="mTaskName" placeholder="e.g. Read 20 pages"></div><div class="form-row"><label>Time</label><input id="mTaskTime" type="time" value="07:00"></div><div class="form-row"><label>Category</label><select id="mTaskCategory"><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option><option value="night">Night</option></select></div><div class="form-row"><label>Icon</label><input id="mTaskIcon" value="✦"></div><div class="button-row"><button class="ghost-btn" id="cancelModal">Cancel</button><button class="primary-btn" id="saveTaskModal">Save task</button></div>`);
 $("#cancelModal").onclick=closeModal;$("#saveTaskModal").onclick=()=>{const title=$("#mTaskName").value.trim();if(!title)return showToast("Enter a task name");data.tasks.push({id:uid("t"),title,time:$("#mTaskTime").value||"07:00",icon:$("#mTaskIcon").value||"✦",category:$("#mTaskCategory").value,active:true});snapshotDay(todayISO);saveData();closeModal();renderAll();selectHistoryDate(todayISO);showToast("Task added")}
}
function openGoalModal(){
 openModal(`<h3>Add a goal</h3><div class="form-row"><label>Goal name</label><input id="mGoalName" placeholder="e.g. Learn JavaScript"></div><div class="form-row"><label>Category</label><input id="mGoalCategory" placeholder="Learning"></div><div class="form-row"><label>Deadline</label><input id="mGoalDeadline" type="date"></div><div class="form-row"><label>Icon</label><input id="mGoalIcon" value="🎯"></div><div class="button-row"><button class="ghost-btn" id="cancelModal">Cancel</button><button class="primary-btn" id="saveGoalModal">Save goal</button></div>`);
 $("#cancelModal").onclick=closeModal;$("#saveGoalModal").onclick=()=>{const title=$("#mGoalName").value.trim();if(!title)return showToast("Enter a goal name");data.goals.push({id:uid("g"),title,category:$("#mGoalCategory").value.trim()||"Personal",icon:$("#mGoalIcon").value||"🎯",progress:0,deadline:$("#mGoalDeadline").value||addDays(todayISO,30)});saveData();closeModal();renderAll();showToast("Goal added")}
}
function openModal(html){$("#modal").innerHTML=html;$("#modalBackdrop").classList.add("open");$("#modalBackdrop").onclick=e=>{if(e.target.id==="modalBackdrop")closeModal()}}
function closeModal(){$("#modalBackdrop").classList.remove("open")}
function showToast(msg){$("#toastText").textContent=msg;$("#toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("#toast").classList.remove("show"),2200)}
function saveProfile(){data.profile.name=$("#settingsName").value.trim()||"Rajjak";data.profile.age=+$("#settingsAge").value||22;saveData();renderAll();showToast("Profile saved")}
function exportData(){const b=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=`my-growth-backup-${todayISO}.json`;a.click();URL.revokeObjectURL(u);showToast("Backup exported")}
function importData(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{data=deepMerge(structuredClone(defaultData),JSON.parse(r.result));saveData();renderAll();showToast("Backup imported")}catch{showToast("Invalid backup file")}};r.readAsText(f);e.target.value=""}
function clearData(){if(!confirm("Delete ALL My Growth data from this browser?"))return;localStorage.removeItem(STORAGE_KEY);data=structuredClone(defaultData);saveData();renderAll();showToast("All data reset")}

init();
