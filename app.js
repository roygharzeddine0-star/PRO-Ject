(() => {
  const $ = id => document.getElementById(id);
  let records = [];
  let modalType = "";
  let editingId = null;
  let selectedProjectId = null;
  const today = () => new Date().toISOString().slice(0,10);
  const uid = () => "r_" + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const niceDate = value => value ? new Date(value + "T12:00:00").toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}) : "No date";
  const projects = () => records.filter(r => r.type === "project");
  const journals = () => records.filter(r => r.type === "journal");
  const experiments = () => records.filter(r => r.type === "experiment");
  const codes = () => records.filter(r => r.type === "code");
  const toast = message => { $("toast").textContent = message; $("toast").classList.add("show"); setTimeout(()=>$("toast").classList.remove("show"),2200); };

  async function refresh() {
    records = await ProjectDB.all();
    render();
  }
  function showView(view) {
    document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
    $(view + "View").classList.add("active");
    document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
    $("crumb").textContent = view.toUpperCase();
    $("sidebar").classList.remove("open");
  }
  function projectCard(p) {
    const count = records.filter(r => r.projectId === p.id && r.type !== "project").length;
    return `<article class="project-card" data-open-project="${p.id}">
      <div class="project-code">${escapeHTML(p.code || "PROJECT FILE")}</div><h3>${escapeHTML(p.title)}</h3>
      <p>${escapeHTML(p.description || "No project description yet.")}</p>
      <div class="card-meta"><span>${count} RECORD${count===1?"":"S"} · UPDATED ${niceDate(p.updatedAt)}</span><span class="tag">${escapeHTML(p.status || "Active")}</span></div>
    </article>`;
  }
  function recordCard(r) {
    const project = projects().find(p => p.id === r.projectId);
    return `<article class="record-card"><div><div class="record-meta">${r.type.toUpperCase()} · ${niceDate(r.date)}${project ? " · "+escapeHTML(project.title) : ""}</div><h3>${escapeHTML(r.title)}</h3><p>${escapeHTML(r.body || r.description || "")}</p>${r.result ? `<p><b>RESULT:</b> ${escapeHTML(r.result)}</p>` : ""}</div><div class="record-actions"><button class="mini-button" data-edit="${r.id}">EDIT</button><button class="mini-button" data-delete="${r.id}">DELETE</button></div></article>`;
  }
  function render() {
    $("projectCount").textContent = projects().length;
    $("activeStat").textContent = String(projects().length).padStart(2,"0");
    $("journalStat").textContent = String(journals().length).padStart(2,"0");
    $("experimentStat").textContent = String(experiments().length).padStart(2,"0");
    $("todayLabel").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"}).toUpperCase();
    const recent = projects().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,3);
    $("recentProjects").innerHTML = recent.map(projectCard).join("");
    $("allProjects").innerHTML = projects().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(projectCard).join("");
    $("emptyDashboard").classList.toggle("show", projects().length === 0);
    $("emptyProjects").classList.toggle("show", projects().length === 0);
    $("projectTotal").textContent = `${projects().length} PROJECT${projects().length===1?"":"S"}`;
    $("journalList").innerHTML = journals().sort((a,b)=>b.date.localeCompare(a.date)).map(recordCard).join("");
    $("experimentList").innerHTML = experiments().sort((a,b)=>b.date.localeCompare(a.date)).map(recordCard).join("");
    $("emptyJournal").classList.toggle("show", journals().length === 0);
    $("emptyExperiments").classList.toggle("show", experiments().length === 0);
    if (selectedProjectId) renderProjectWorkspace();
    applySearches();
  }
  function renderProjectWorkspace() {
    const p = projects().find(x => x.id === selectedProjectId);
    if (!p) { selectedProjectId = null; showView("projects"); return; }
    const own = records.filter(r => r.projectId === p.id && r.type !== "project");
    const j = own.filter(r => r.type === "journal").sort((a,b)=>b.date.localeCompare(a.date));
    const ex = own.filter(r => r.type === "experiment").sort((a,b)=>b.date.localeCompare(a.date));
    const c = own.filter(r => r.type === "code").sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    $("workspaceCode").textContent = p.code || "PROJECT FILE"; $("workspaceTitle").textContent = p.title;
    $("workspaceDescription").textContent = p.description || "No project description yet.";
    $("workspaceJournalCount").textContent = String(j.length).padStart(2,"0");
    $("workspaceExperimentCount").textContent = String(ex.length).padStart(2,"0");
    $("workspaceCodeCount").textContent = String(c.length).padStart(2,"0");
    $("workspaceStatus").textContent = (p.status || "Active").toUpperCase();
    $("workspaceJournalList").innerHTML = j.map(recordCard).join("");
    $("workspaceExperimentList").innerHTML = ex.map(recordCard).join("");
    $("workspaceRecent").innerHTML = own.sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||"")).slice(0,5).map(recordCard).join("") || '<p class="muted">No activity yet. Start with a journal entry, experiment or code file.</p>';
    $("workspaceCodeList").innerHTML = c.map(r=>`<article class="code-card"><div class="record-meta">CODE FILE · ${niceDate((r.updatedAt||"").slice(0,10))}</div><h3>${escapeHTML(r.title)}</h3><p>${escapeHTML(r.description||"No description provided.")}</p><div class="code-card-actions"><button class="mini-button" data-edit="${r.id}">EDIT</button><button class="mini-button" data-delete="${r.id}">DELETE</button></div>${r.codeText?`<details><summary>VIEW CODE</summary><pre><code>${escapeHTML(r.codeText)}</code></pre></details>`:""}</article>`).join("");
    $("workspaceJournalEmpty").classList.toggle("show",!j.length); $("workspaceExperimentEmpty").classList.toggle("show",!ex.length); $("workspaceCodeEmpty").classList.toggle("show",!c.length);
  }
  function showProjectTab(tab) {
    ["overview","journal","experiments","codes"].forEach(t=>$("project"+t[0].toUpperCase()+t.slice(1)+"Panel").classList.toggle("active",t===tab));
    document.querySelectorAll("[data-project-tab]").forEach(b=>b.classList.toggle("active",b.dataset.projectTab===tab));
  }
  function openProject(id) {
    selectedProjectId=id; showView("projectWorkspace"); showProjectTab("overview"); renderProjectWorkspace();
  }
  function applySearches() {
    const filter = (container, query, attr) => {
      const q = $(query).value.toLowerCase();
      $(container).querySelectorAll(attr).forEach(el => el.style.display = el.textContent.toLowerCase().includes(q) ? "" : "none");
    };
    filter("allProjects","projectSearch",".project-card");
    filter("journalList","journalSearch",".record-card");
    filter("experimentList","experimentSearch",".record-card");
  }
  function field(label,name,placeholder="",type="text",value="") {
    if (type === "textarea") return `<div class="field"><label>${label}</label><textarea name="${name}" placeholder="${placeholder}">${escapeHTML(value)}</textarea></div>`;
    return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" placeholder="${placeholder}" value="${escapeHTML(value)}"></div>`;
  }
  function projectOptions(selected="") {
    return `<div class="field"><label>LINK TO PROJECT</label><select name="projectId"><option value="">Independent / general</option>${projects().map(p=>`<option value="${p.id}" ${p.id===selected?"selected":""}>${escapeHTML(p.title)}</option>`).join("")}</select></div>`;
  }
  function openModal(type, existing=null) {
    modalType = type; editingId = existing?.id || null;
    const edit = !!existing;
    const title = type === "project" ? "Project file" : type === "journal" ? "Journal entry" : type === "experiment" ? "Experiment record" : "Code file";
    $("modalTitle").textContent = (edit ? "Edit " : "New ") + title;
    let html = "";
    if (type === "project") {
      html += field("PROJECT NAME","title","e.g. LINK wireless adapter", "text",existing?.title);
      html += field("PROJECT CODE","code","e.g. LINK-001","text",existing?.code);
      html += field("DESCRIPTION / OBJECTIVE","description","What problem are you solving?", "textarea",existing?.description);
      html += `<div class="field"><label>STATUS</label><select name="status"><option ${existing?.status==="Active"?"selected":""}>Active</option><option ${existing?.status==="Planning"?"selected":""}>Planning</option><option ${existing?.status==="On hold"?"selected":""}>On hold</option><option ${existing?.status==="Completed"?"selected":""}>Completed</option></select></div>`;
    } else if (type === "code") {
      html += field("CODE NAME","title","e.g. FRAME remote receiver", "text",existing?.title);
      html += field("DESCRIPTION","description","What does this code do?", "textarea",existing?.description);
      html += field("CODE CONTENT","codeText","Paste or write your code here...", "textarea",existing?.codeText);
      html += `<input type="hidden" name="projectId" value="${escapeHTML(existing?.projectId || selectedProjectId || "")}">`;
    } else {
      html += projectOptions(existing?.projectId || selectedProjectId || "");
      html += field("TITLE","title",type==="journal"?"What did you discover?":"What are you testing?", "text",existing?.title);
      html += field("DATE","date","","date",existing?.date || today());
      if (type === "journal") html += field("NOTES","body","Record the idea, progress, decisions or problems...", "textarea",existing?.body);
      else {
        html += field("HYPOTHESIS","body","What do you expect to happen?", "textarea",existing?.body);
        html += field("METHOD","method","How will you test it?", "textarea",existing?.method);
        html += field("RESULT","result","What actually happened?", "textarea",existing?.result);
        html += field("NEXT STEP","nextStep","What will you change or test next?", "textarea",existing?.nextStep);
      }
    }
    $("formFields").innerHTML = html;
    $("modalBackdrop").classList.add("open");
  }
  function closeModal() { $("modalBackdrop").classList.remove("open"); $("recordForm").reset(); editingId = null; }
  async function saveForm(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    if (!data.title?.trim()) { toast("Add a title first."); return; }
    const old = records.find(r=>r.id===editingId);
    const record = {...old, ...data, id:editingId || uid(), type:modalType, createdAt:old?.createdAt || new Date().toISOString(), updatedAt:new Date().toISOString()};
    if (modalType !== "project" && !record.projectId && selectedProjectId) record.projectId = selectedProjectId;
    if (modalType === "project") record.updatedAt = new Date().toISOString();
    else if (!record.date) record.date = today();
    await ProjectDB.put(record);
    closeModal(); await refresh(); toast(editingId ? "Record updated." : "Record saved.");
  }
  async function deleteRecord(id) {
    const r = records.find(x=>x.id===id);
    if (!r) return;
    if (!confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    await ProjectDB.remove(id); await refresh(); toast("Record deleted.");
  }
  function editRecord(id) { const r=records.find(x=>x.id===id); if(r) openModal(r.type,r); }
  async function exportBackup() {
    const payload = {app:"PRO-Ject",version:"1.0.0",exportedAt:new Date().toISOString(),records};
    const blob = new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url = URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=`PRO-Ject-backup-${today()}.json`; a.click(); URL.revokeObjectURL(url); toast("Backup exported.");
  }
  async function importBackup(file) {
    try {
      const data=JSON.parse(await file.text());
      if(data.app!=="PRO-Ject" || !Array.isArray(data.records)) throw new Error("Invalid backup");
      if(!confirm(`Import ${data.records.length} records? This replaces the current local workspace.`)) return;
      await ProjectDB.replaceAll(data.records); await refresh(); toast("Backup restored.");
    } catch { toast("That backup file could not be read."); }
  }
  document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));
  $("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  $("newProjectTop").onclick=$("newProjectLibrary").onclick=$("firstProject").onclick=()=>openModal("project");
  $("newJournal").onclick=$("quickJournal").onclick=()=>openModal("journal");
  $("newExperiment").onclick=$("quickExperiment").onclick=()=>openModal("experiment");
  $("backToProjects").onclick=()=>{selectedProjectId=null;showView("projects");};
  $("editWorkspaceProject").onclick=()=>{const p=projects().find(x=>x.id===selectedProjectId);if(p)openModal("project",p);};
  $("workspaceNewJournal").onclick=()=>openModal("journal");
  $("workspaceNewExperiment").onclick=()=>openModal("experiment");
  $("workspaceNewCode").onclick=()=>openModal("code");
  document.querySelectorAll("[data-project-tab]").forEach(b=>b.addEventListener("click",()=>showProjectTab(b.dataset.projectTab)));
  $("closeModal").onclick=$("cancelModal").onclick=closeModal;
  $("recordForm").addEventListener("submit",saveForm);
  $("exportBtn").addEventListener("click",exportBackup);
  $("importFile").addEventListener("change",e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value="";});
  ["projectSearch","journalSearch","experimentSearch"].forEach(id=>$(id).addEventListener("input",applySearches));
  document.body.addEventListener("click",e=>{
    const card=e.target.closest("[data-open-project]");
    if(card){openProject(card.dataset.openProject);}
    const edit=e.target.closest("[data-edit]"); if(edit)editRecord(edit.dataset.edit);
    const del=e.target.closest("[data-delete]"); if(del)deleteRecord(del.dataset.delete);
  });
  // Import is available from the Backup button's long-press/context menu and dashboard shortcut.
  $("exportBtn").addEventListener("contextmenu",e=>{e.preventDefault();$("importFile").click();});
  $("exportBtn").title="Tap to export backup; long-press/right-click to restore a backup";
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
  }
  refresh().catch(()=>toast("Could not open local database."));
})();