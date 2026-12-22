const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const state = {scenario:"", generation:842, demand:716, renewable:38, health:98.4, events:3, processed:3, fault:false, solarLow:false, demandHigh:false};
const defaultState = {...state};
const componentData = [
  {name:"Main power plant",type:"Generation",value:"420 MW",priority:"—",status:"Online"},
  {name:"Solar farm",type:"Renewable",value:"180 MW",priority:"—",status:"Online"},
  {name:"Substation A",type:"Distribution",value:"Load balancing",priority:"High",status:"Online"},
  {name:"Industry",type:"Consumer",value:"210 MW demand",priority:"3",status:"Online"},
  {name:"Residential area",type:"Consumer",value:"180 MW demand",priority:"2",status:"Online"},
  {name:"Battery bank",type:"Storage",value:"78% charged",priority:"Reserve",status:"Online"},
  {name:"Hospital",type:"Critical consumer",value:"Priority load",priority:"1",status:"Online"},
  {name:"City load",type:"Consumer",value:"326 MW demand",priority:"4",status:"Online"}
];
let toastTimer;
let hospitalNeedsPower = false;
let hospitalDemoTimer = null;
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2800)}
function updateClock(){const now=new Date();$("#clock").textContent=now.toLocaleTimeString("en-IN",{hour12:false})}
setInterval(updateClock,1000);updateClock();
function addEvent(title,desc,kind="info",source="Simulation engine"){const list=$("#eventList");const item=document.createElement("div");item.className="event-item";const symbol=kind==="success"?"✓":kind==="warn"?"!":"ϟ";item.innerHTML=`<span class="event-symbol ${kind}">${symbol}</span><div><b>${title}</b><p>${desc}</p><small>Just now · ${source}</small></div>`;list.prepend(item);while(list.children.length>5)list.lastElementChild.remove();state.events=list.children.length;state.processed++;$("#eventCount").textContent=`${state.events} EVENTS`;$("#processedEvents").textContent=state.processed}
function updateUI(){
 $("#generation").textContent=state.generation;$("#demandValue").textContent=state.demand;$("#demandBar").style.width=Math.min(100,state.demand/10)+"%";$("#demandPercent").textContent=Math.round(state.demand/10)+"%";$("#renewable").textContent=state.renewable;$("#renewBar").style.width=state.renewable+"%";$("#healthValue").textContent=state.health.toFixed(1);$("#healthRingText").textContent=Math.round(state.health);$("#balanceValue").textContent=(state.generation-state.demand>=0?"+":"")+(state.generation-state.demand);$("#activeComponents").textContent=state.fault?7:8;$("#criticalServed").textContent=state.health<75?95:100;$("#generationChartBar").style.height=Math.min(100,state.generation/10)+"%";$("#demandChartBar").style.height=Math.min(100,state.demand/10)+"%";$("#generationChartLabel").textContent=state.generation;$("#demandChartLabel").textContent=state.demand;$("#solarOutput").textContent=(state.solarLow?72:180)+" MW";$("#batteryStatus").textContent=state.demandHigh?"62% charged":"78% charged";$("#healthTag").textContent=state.health>=90?"● Optimal":state.health>=75?"● Under stress":"● Critical";$("#sidebar-status").textContent=state.health>=90?"Grid stable":state.health>=75?"Grid under stress":"Critical grid stress";$("#faultMarker").classList.toggle("hidden",!state.fault);$("#faultMarker").style.left="66%";$("#industryServed").textContent=state.demandHigh?"Limited":"Served";$("#industryServed").className="priority-status "+(state.demandHigh?"limited":"served");$("#cityServed").textContent=state.demandHigh?"Limited":"Served";$("#cityServed").className="priority-status "+(state.demandHigh?"limited":"served");
 $("#healthTag").style.color=state.health>=90?"var(--green)":state.health>=75?"var(--yellow)":"var(--red)";
}
function recommendation(title,body,confidence=96){$("#recommendation").innerHTML=`<div class="rec-icon">✦</div><div><b>${title}</b><p>${body}</p><small>CONFIDENCE <b>${confidence}%</b></small></div>`}
function scenarioResult(title,description,actions,status="ANALYZED"){const el=$("#scenarioResult");$("#scenarioStatus").textContent=status;el.className="result-summary";el.innerHTML=`<div class="result-stats"><div class="result-stat"><small>Generation</small><b>${state.generation} <small>MW</small></b></div><div class="result-stat"><small>Demand</small><b>${state.demand} <small>MW</small></b></div><div class="result-stat"><small>Grid health</small><b>${state.health.toFixed(1)}<small>%</small></b></div></div><h3>${title}</h3><p>${description}</p><div class="result-actions"><b>Recommended agent actions</b><ul>${actions.map(a=>`<li>${a}</li>`).join("")}</ul></div>`}
function runScenario(type){
 state.scenario=type;state.generation=842;state.demand=716;state.renewable=38;state.health=98.4;state.fault=false;state.solarLow=false;state.demandHigh=false;
 if(type==="demand"){state.demand=895;state.health=91.2;state.demandHigh=true;recommendation("Demand surge detected","The demand agent detected a 25% increase. Keep critical consumers prioritized and discharge battery storage to support peak load.",92);scenarioResult("Demand surge simulation","Consumer demand increased by 25%. The grid remains operational, but reserve margin has narrowed.",["Use battery storage to reduce the generation-demand gap.","Keep hospital and residential consumers at higher priority.","Monitor industrial and city loads for further increases."]);}
 if(type==="solar"){state.generation=734;state.renewable=15;state.health=89.6;state.solarLow=true;recommendation("Renewable output is reduced","Cloud cover has lowered solar contribution. The controller should compensate using dispatchable generation and storage.",94);scenarioResult("Low solar generation","Solar farm output reduced from 180 MW to 72 MW. The controller must rebalance generation against demand.",["Increase output from the main power plant where available.","Discharge battery storage to bridge the shortfall.","Keep solar generation forecasts under observation."]);}
 if(type==="failure"){state.generation=842;state.demand=716;state.health=93.5;state.fault=true;recommendation("Transmission fault isolated","A line fault was detected in the virtual network. The graph agent identifies an alternate route while protecting high-priority loads.",95);scenarioResult("Transmission line failure","One virtual transmission link is disabled. The simulator marks the fault and recommends rerouting through an alternate available path.",["Isolate the failed transmission line.","Use graph path-finding to identify an alternate route.","Check the alternate route's capacity before rerouting."]);}
 if(type==="combined"){state.generation=734;state.demand=895;state.renewable=15;state.health=67.8;state.fault=true;state.solarLow=true;state.demandHigh=true;recommendation("Multiple grid stressors detected","The combined scenario creates a supply shortfall and a transmission fault. Protect critical loads first and apply controlled load management.",97);scenarioResult("Combined grid stress","Demand exceeds available generation while solar output is low and one line is unavailable. This is a high-stress simulated condition.","".split(""),"REVIEW REQUIRED");const ul=$(".result-actions ul");ul.innerHTML="<li>Prioritize hospital and essential residential supply through the priority queue.</li><li>Route power around the failed line only if alternate capacity is sufficient.</li><li>Use available storage and dispatchable generation to reduce the shortfall.</li><li>Limit non-critical industrial and general loads if the simulated deficit persists.</li>";}
 // Ask the Flask backend to calculate the selected scenario. The local simulation remains a fallback if the API is offline.
 fetch("/api/scenario",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scenario:type})})
   .then(r=>{if(!r.ok)throw new Error("Backend request failed");return r.json()})
   .then(data=>{if(!data.ok)return;const s=data.state;state.generation=s.generation_mw;state.demand=s.demand_mw;state.renewable=s.renewable_percent;state.health=s.grid_health;state.fault=s.fault;state.solarLow=type==="solar"||type==="combined";state.demandHigh=type==="demand"||type==="combined";updateUI();if(data.recommendations&&data.recommendations.length){recommendation(data.title,data.recommendations.join(" "),type==="combined"?97:94)}if(data.alternate_route&&data.alternate_route.length){addEvent("Alternate route calculated",data.alternate_route.join(" → "),"success","Graph path-finding API")}})
   .catch(()=>{ /* Running from file:// keeps the original frontend simulation usable. */ });
 updateUI();$("#eventList").innerHTML="";state.events=0;addEvent(`${type==="demand"?"Demand surge":type==="solar"?"Solar output drop":type==="failure"?"Transmission fault":"Combined grid stress"} activated`, "Scenario applied to the virtual electricity grid.",type==="combined"?"warn":"info","Flask backend / simulation");$("#eventCount").textContent=`${state.events} EVENT`;$("#sidebar-status").textContent=state.health<75?"Critical grid stress":"Scenario active";$$("[data-scenario]").forEach(b=>b.classList.toggle("selected",b.dataset.scenario===type));toast("Scenario applied to the virtual grid");
}
$$(".nav-item").forEach(btn=>btn.addEventListener("click",()=>showView(btn.dataset.view)));
function showView(name){$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));$$(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${name}`));const labels={overview:"OVERVIEW",grid:"GRID TOPOLOGY",scenarios:"SCENARIO LAB",analytics:"ANALYTICS"};const titles={overview:"Smart Grid Overview",grid:"Grid topology",scenarios:"Scenario lab",analytics:"Analytics & performance"};$("#view-name").textContent=labels[name];$("#page-title").textContent=titles[name];if(name==="grid")renderGridPage();if(name==="analytics")updateUI();window.scrollTo({top:0,behavior:"smooth"})}
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));
$$("[data-scenario]").forEach(btn=>btn.addEventListener("click",()=>{if($("#view-scenarios").classList.contains("active")){$$("[data-scenario]").forEach(b=>b.classList.toggle("selected",b.dataset.scenario===btn.dataset.scenario));state.selected=btn.dataset.scenario;return}runScenario(btn.dataset.scenario)}));
$("#runScenario").addEventListener("click",()=>runScenario(state.selected||"demand"));
$("#restoreGrid").addEventListener("click",resetSimulation);
$("#resetBtn").addEventListener("click",resetSimulation);
function resetSimulation(){Object.assign(state,{generation:842,demand:716,renewable:38,health:98.4,events:3,processed:3,fault:false,solarLow:false,demandHigh:false,scenario:"",selected:""});updateUI();$("#eventList").innerHTML=`<div class="event-item"><span class="event-symbol success">✓</span><div><b>Grid restored to normal</b><p>All scenario changes have been cleared.</p><small>Just now · Operator</small></div></div><div class="event-item"><span class="event-symbol info">ϟ</span><div><b>All transmission links active</b><p>Virtual network is back to its baseline state.</p><small>Just now · Grid controller</small></div></div>`;state.events=2;$("#eventCount").textContent="2 EVENTS";recommendation("Grid balance is healthy","Current generation can meet estimated demand. Maintain normal routing and monitor renewable output.",96);$("#scenarioStatus").textContent="READY";$("#scenarioResult").className="result-empty";$("#scenarioResult").innerHTML='<div class="empty-illustration">ϟ</div><h3>Ready to simulate</h3><p>Select a scenario and run it to see changes in demand, generation, grid health, and suggested actions.</p>';$$("[data-scenario]").forEach(b=>b.classList.remove("selected"));toast("Grid restored to baseline")}
$("#analyzeBtn").addEventListener("click",()=>{let title,body,conf;if(state.health<75){title="Critical stress: protect priority loads";body="The simulated grid is under severe stress. Prioritize hospital services, evaluate alternate paths, and manage non-critical demand.";conf=97}else if(state.demand>state.generation){title="Demand exceeds available generation";body="Use storage and available dispatchable generation, then apply priority-based load management if the deficit continues.";conf=94}else if(state.fault){title="Rerouting recommendation ready";body="The failed line should remain isolated. Verify alternate path capacity and preserve service to the hospital and essential consumers.";conf=95}else if(state.solarLow){title="Compensate for reduced solar output";body="Increase dispatchable generation if available and use battery storage to smooth the simulated renewable shortfall.";conf=93}else{title="Grid balance is healthy";body="Current generation can meet estimated demand. Maintain normal routing and monitor renewable output.";conf=96}recommendation(title,body,conf);addEvent("AI decision analysis completed",title,"success","AI decision layer");toast("Analysis complete — recommendation updated")});
$("#clearEvents").addEventListener("click",()=>{$("#eventList").innerHTML='<div class="event-item"><span class="event-symbol success">✓</span><div><b>Event history cleared</b><p>New simulation events will appear here.</p><small>Just now · Operator</small></div></div>';state.events=1;$("#eventCount").textContent="1 EVENT";toast("Event history cleared")});
function renderGridPage(){const target=$("#largeGrid");if(!target.dataset.ready){target.innerHTML=$("#gridCanvas").innerHTML;target.dataset.ready="true";target.querySelectorAll(".grid-node").forEach(n=>n.style.transform="translate(-50%,-15%)");target.querySelectorAll(".grid-node").forEach(n=>n.addEventListener("click",()=>toast(`${n.querySelector("b")?.textContent||"Grid node"} · ${n.querySelector("small")?.textContent||"Status available"}`)));}paintCalculatedRoute([],"hospital",0);const table=$("#nodeTable");table.innerHTML=componentData.map((n,i)=>{let status=state.fault&&n.name==="Substation A"?"Degraded":n.status;let cls=status==="Degraded"?"warn":status==="Offline"?"danger":"";let value=n.name==="Solar farm"?(state.solarLow?"72 MW":"180 MW"):n.value;return `<tr><td>${n.name}</td><td><span class="type-chip">${n.type}</span></td><td>${value}</td><td>${n.priority}</td><td><span class="status-dot ${cls}"></span>${status}</td></tr>`}).join("")}
const routeGraph = [
  {a:"plant",b:"solar",cost:1,edge:"plant-solar"},
  {a:"solar",b:"substation",cost:1,edge:"solar-substation"},
  {a:"substation",b:"industry",cost:1.5,edge:"substation-industry"},
  {a:"plant",b:"home",cost:1.1,edge:"plant-residential"},
  {a:"home",b:"battery",cost:1,edge:"residential-battery"},
  {a:"battery",b:"substation",cost:.7,edge:"battery-substation"},
  {a:"battery",b:"city",cost:1,edge:"battery-city"},
  {a:"industry",b:"city",cost:1,edge:"industry-city"},
  {a:"substation",b:"hospital",cost:1,edge:"substation-hospital"},
  {a:"hospital",b:"city",cost:1,edge:"hospital-city"}
];
const targetNames={hospital:"Hospital",industry:"Industry",home:"Residential",city:"City load"};
function findRoute(start,finish){
  const pending=[{node:start,cost:0,path:[start],edges:[]}],best={};
  while(pending.length){pending.sort((x,y)=>x.cost-y.cost);const current=pending.shift();if(best[current.node]!==undefined&&best[current.node]<=current.cost)continue;best[current.node]=current.cost;if(current.node===finish)return current;
    routeGraph.forEach(e=>{let next=null;if(e.a===current.node)next=e.b;else if(e.b===current.node)next=e.a;if(next&&!current.path.includes(next))pending.push({node:next,cost:current.cost+e.cost,path:[...current.path,next],edges:[...current.edges,e.edge]})});
  }return null;
}
function paintCalculatedRoute(activeEdges,target,demand){
  [$("#gridCanvas"),$("#largeGrid")].filter(Boolean).forEach(map=>{
    map.querySelectorAll("[data-edge]").forEach(edge=>edge.classList.remove("active-wire","hospital-wire"));
    activeEdges.forEach(name=>map.querySelector(`[data-edge="${name}"]`)?.classList.add("active-wire"));
    map.querySelectorAll("[data-node]").forEach(node=>node.classList.toggle("needs-power",node.dataset.node===target&&demand>0));
    const targetNode=map.querySelector(`[data-node="${target}"]`);if(targetNode){const small=targetNode.querySelector("small");if(small&&demand>0)small.textContent=`${demand} MW requested`;else if(small&&target==="hospital")small.textContent="Priority 1";}
  });
}
function calculateInputRoute(){
  const target=$("#routeTarget")?.value||"hospital";
  const demand=Number($("#routeDemandMW")?.value);
  const generation=Number($("#routeGenerationMW")?.value);
  const result=$("#routeResult");
  if(!Number.isFinite(demand)||!Number.isFinite(generation)||demand<0||generation<0){result.className="route-result error";result.innerHTML="<b>Invalid input</b><span>Enter valid non-negative MW values.</span>";return;}
  if(demand===0){paintCalculatedRoute([],target,0);result.className="route-result";result.innerHTML="<b>No load requested</b><span>Requested demand is 0 MW, so no transmission path is activated.</span>";addEvent("No load requested",`${targetNames[target]} demand is 0 MW; active route cleared.` ,"info","Input routing engine");return;}
  const route=findRoute("plant",target);
  if(!route){paintCalculatedRoute([],target,0);result.className="route-result error";result.innerHTML="<b>No route available</b><span>The network graph has no path to this destination.</span>";return;}
  const enough=generation>=demand;
  if(enough){paintCalculatedRoute(route.edges,target,demand);result.className="route-result";result.innerHTML=`<b>Route updated · ${targetNames[target]} · ${demand} MW</b><span>Supply available: ${generation} MW · Margin: ${generation-demand} MW<br>Calculated path: ${route.path.map(n=>({plant:"Power plant",solar:"Solar farm",substation:"Substation A",industry:"Industry",home:"Residential",battery:"Battery bank",hospital:"Hospital",city:"City load"}[n])).join(" → ")}<br>Path cost: ${route.cost.toFixed(1)} (relative units). Green lines show the selected path.</span>`;addEvent("Input-based route updated",`${demand} MW to ${targetNames[target]} via ${route.path.join(" → ")}`,"success","Graph path-finding engine");toast(`Route recalculated for ${demand} MW`);}
  else{paintCalculatedRoute([],target,0);result.className="route-result warning";result.innerHTML=`<b>Insufficient generation · route not activated</b><span>${targetNames[target]} requests ${demand} MW, but only ${generation} MW is available. Shortfall: ${demand-generation} MW. Increase available generation or reduce the request.</span>`;addEvent("Power shortfall detected",`${demand-generation} MW shortfall for ${targetNames[target]}; no route activated.` ,"warn","Input routing engine");toast("Insufficient generation for this request");}
}
$("#routeInputForm")?.addEventListener("submit",event=>{
  event.preventDefault();
  const target = $("#routeTarget").value;
  const demand = Number($("#routeDemandMW").value);
  const generation = Number($("#routeGenerationMW").value);
  const failedEdge = $("#failedEdge")?.value || "none";
  if (!Number.isFinite(demand) || !Number.isFinite(generation) || demand < 0 || generation < 0) {
    const result = $("#routeResult"); result.className="route-result error"; result.innerHTML="<b>Invalid input</b><span>Enter valid non-negative MW values.</span>"; return;
  }
  const query = new URLSearchParams({target, demand:String(demand), generation:String(generation), failedEdge});
  window.open(`route-results.html?${query.toString()}`, "_blank", "noopener");
  const result = $("#routeResult"); result.className="route-result"; result.innerHTML="<b>Results dashboard opened</b><span>Your input and line-fault condition were sent to a separate results tab.</span>";
});
$("#routeTarget")?.addEventListener("change",()=>{if($("#routeResult")?.querySelector("b")?.textContent!=="Waiting for input")calculateInputRoute();});
// Recalculate immediately when the operator edits either MW field; this makes the topology respond to the entered values.
["#routeDemandMW","#routeGenerationMW"].forEach(selector=>$(selector)?.addEventListener("input",()=>{if($("#routeResult")?.querySelector("b")?.textContent!=="Waiting for input")calculateInputRoute();}));
paintCalculatedRoute([],"hospital",0);
updateUI();
