import {useEffect,useMemo,useRef,useState} from 'react'
import {Activity, AlertTriangle, ArrowUpRight, Car, CheckCircle2, Clock3, FileVideo, Gauge, LayoutDashboard, Loader2, MapPin, RefreshCw, ShieldAlert, Signal, Trash2, UploadCloud, Video, X} from 'lucide-react'
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {Analysis,getAnalyses,uploadVideo,api} from './api'

const fmt=(n:number)=>new Intl.NumberFormat().format(n)
function App(){
 const [items,setItems]=useState<Analysis[]>([])
 const [selected,setSelected]=useState<Analysis|null>(null)
 const [file,setFile]=useState<File|null>(null)
 const [progress,setProgress]=useState(0)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const input=useRef<HTMLInputElement>(null)
 const refresh=async()=>{try{setItems(await getAnalyses());setError('')}catch{setError('Cannot reach the API. Start the backend at http://127.0.0.1:8000.')}} 
 useEffect(()=>{refresh()},[])
 const latest=selected||items[0]||null
 const chart=useMemo(()=>Object.entries(latest?.vehicle_counts||{}).map(([name,count])=>({name:name[0].toUpperCase()+name.slice(1),count})),[latest])
 async function run(){if(!file)return;setBusy(true);setError('');setNotice('');setProgress(0);try{const result=await uploadVideo(file,setProgress);setSelected(result);setItems(old=>[result,...old.filter(x=>x.id!==result.id)]);setFile(null);if(input.current)input.current.value='';setNotice('Video analyzed successfully. Review the estimates before drawing conclusions.')}catch(e:any){setError(e?.response?.data?.detail||e.message||'Analysis failed.')}finally{setBusy(false)}}
 async function remove(id:number){try{await api.delete(`/api/analyses/${id}`);setItems(old=>old.filter(x=>x.id!==id));if(selected?.id===id)setSelected(null);setNotice('Analysis record deleted.')}catch{setError('Could not delete this record.')}}
 const level=latest?.congestion_level||'—'
 return <div className="app-shell">
  <aside className="sidebar">
   <div className="brand"><div className="brand-mark"><Activity size={21}/></div><div><b>FlowSight<span>AI</span></b><small>TRAFFIC INTELLIGENCE</small></div></div>
   <div className="nav-label">WORKSPACE</div><div className="nav-item active"><LayoutDashboard size={17}/> Overview</div>
   <div className="nav-item" onClick={()=>input.current?.click()}><Video size={17}/> Analyze footage</div>
   <div className="nav-label second">SYSTEM</div><div className="status"><i/> API connection <b>Live</b></div>
   <div className="sidebar-bottom"><div className="mini-icon"><Signal size={16}/></div><div><b>Smart mobility</b><small>Prototype environment</small></div></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><div className="eyebrow">INTELLIGENT MOBILITY PLATFORM</div><h1>Traffic overview</h1><p>Turn road footage into actionable traffic insights.</p></div><button className="ghost-btn" onClick={refresh}><RefreshCw size={15}/> Refresh</button></header>
   {error&&<div className="alert error"><AlertTriangle size={17}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}
   {notice&&<div className="alert success"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
   <section className="upload-panel">
    <div className="upload-copy"><div className="section-kicker">VIDEO ANALYTICS</div><h2>Analyze a traffic camera clip</h2><p>Upload road footage to detect vehicles, estimate congestion and generate a signal-time suggestion.</p><div className="file-rules"><span><CheckCircle2 size={14}/> MP4, MOV, AVI, MKV</span><span><CheckCircle2 size={14}/> Up to 150 MB</span><span><CheckCircle2 size={14}/> YOLO + ByteTrack</span></div></div>
    <div className="upload-action"><input ref={input} type="file" accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,.mkv,.m4v" hidden onChange={e=>{setFile(e.target.files?.[0]||null);setError('')}}/>
     {file?<div className="selected-file"><FileVideo size={22}/><div><b>{file.name}</b><small>{(file.size/1024/1024).toFixed(1)} MB</small></div><button onClick={()=>{setFile(null);if(input.current)input.current.value=''}}><X size={16}/></button></div>:<button className="dropzone" onClick={()=>input.current?.click()}><UploadCloud size={25}/><b>Choose video file</b><span>or click to browse your device</span></button>}
     {busy?<div className="progress-wrap"><div className="progress-label"><span>Analyzing video…</span><b>{progress}% uploaded</b></div><div className="progress"><i style={{width:`${progress}%`}}/></div><small>Inference continues after upload. Please wait.</small></div>:<button className="primary-btn" disabled={!file} onClick={run}><Activity size={16}/> Run traffic analysis <ArrowUpRight size={16}/></button>}
    </div>
   </section>
   <div className="section-heading"><div><div className="section-kicker">LIVE INSIGHTS</div><h2>Analysis snapshot</h2></div><span className="updated"><i/> {latest?'Latest completed analysis':'Waiting for first analysis'}</span></div>
   <section className="metrics">
    <Metric icon={<Car/>} label="Unique tracked vehicles" value={latest?fmt(latest.unique_vehicles):'—'} hint="Track IDs, when available"/>
    <Metric icon={<Gauge/>} label="Peak vehicles / frame" value={latest?fmt(latest.peak_vehicles):'—'} hint="Highest sampled frame"/>
    <Metric icon={<Activity/>} label="Congestion estimate" value={level} hint="Light / moderate / heavy" tone={level==='Heavy'?'red':level==='Moderate'?'amber':'green'}/>
    <Metric icon={<Clock3/>} label="Video duration" value={latest?`${latest.duration_seconds.toFixed(1)}s`:'—'} hint="Source clip duration"/>
   </section>
   <section className="content-grid">
    <div className="panel chart-panel"><div className="panel-head"><div><h3>Vehicle observations</h3><p>Detection observations by class across sampled frames</p></div><span className="tag">YOLO</span></div>
     {chart.length?<ResponsiveContainer width="100%" height={245}><BarChart data={chart} margin={{top:10,right:8,left:-18,bottom:0}}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf4"/><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{fill:'#77849a',fontSize:12}}/><YAxis tickLine={false} axisLine={false} tick={{fill:'#77849a',fontSize:12}}/><Tooltip cursor={{fill:'#f3f6fa'}}/><Bar dataKey="count" fill="#3979ee" radius={[6,6,0,0]} maxBarSize={48}/></BarChart></ResponsiveContainer>:<Empty icon={<Car/>} title="No vehicle data yet" text="Upload a traffic clip to populate class observations."/>}
     {latest?.count_note&&<div className="footnote">{latest.count_note}</div>}
    </div>
    <div className="panel signal-panel"><div className="panel-head"><div><h3>Signal timing suggestion</h3><p>Demand-weighted illustrative plan</p></div><span className="signal-icon"><Signal size={18}/></span></div>
     {latest?.recommendation?.green_seconds?Object.entries(latest.recommendation.green_seconds).map(([lane,secs])=><div className="signal-row" key={lane}><div><span className="green-dot"/>{lane}</div><b>{secs}s <small>green</small></b></div>):<Empty icon={<Signal/>} title="No recommendation yet" text="Signal suggestions appear after analysis."/>}
     <div className="warning-note"><ShieldAlert size={15}/><span>Advisory only. Do not use as a live signal-control instruction.</span></div>
    </div>
   </section>
   <section className="panel history-panel"><div className="panel-head"><div><h3>Recent analyses</h3><p>Your latest traffic video reports</p></div><span className="count-pill">{items.length} records</span></div>
    {items.length?<div className="table-wrap"><table><thead><tr><th>VIDEO</th><th>DATE</th><th>VEHICLES</th><th>CONGESTION</th><th>EVENT FLAGS</th><th/></tr></thead><tbody>{items.map(item=><tr key={item.id} className={selected?.id===item.id?'chosen':''}><td><button className="video-name" onClick={()=>setSelected(item)}><FileVideo size={16}/>{item.filename}</button></td><td>{item.created_at?new Date(item.created_at).toLocaleString(): '—'}</td><td>{fmt(item.unique_vehicles)}</td><td><span className={`level ${item.congestion_level.toLowerCase()}`}>{item.congestion_level}</span></td><td>{item.events.length}</td><td><button className="icon-btn" title="Delete report" onClick={()=>remove(item.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table></div>:<Empty icon={<FileVideo/>} title="No analyses saved" text="Your uploaded traffic reports will appear here."/>}
   </section>
   {latest&&<section className="panel detail-panel"><div className="panel-head"><div><h3>Selected report · #{latest.id}</h3><p>{latest.filename}</p></div><span className={`level ${latest.congestion_level.toLowerCase()}`}>{latest.congestion_level} congestion</span></div>
    <div className="detail-grid"><div><small>SAMPLED FRAMES</small><b>{fmt(latest.sampled_frames)}</b></div><div><small>DETECTION OBSERVATIONS</small><b>{fmt(latest.total_detections)}</b></div><div><small>POSSIBLE EVENTS</small><b>{latest.events.length}</b></div></div>
    {latest.events.length?<div className="events">{latest.events.map((ev,i)=><div className="event" key={i}><AlertTriangle size={16}/><div><b>{ev.type.replaceAll('_',' ')}</b><p>{ev.description} Track #{ev.track_id} · Review required</p></div></div>)}</div>:<div className="no-events"><CheckCircle2 size={16}/> No configured event indicators were flagged in this clip.</div>}
   </section>}
   <footer>FlowSight AI · Prototype traffic analytics · Results are estimates and require human review.</footer>
  </main>
 </div>
}
function Metric({icon,label,value,hint,tone='blue'}:{icon:React.ReactNode,label:string,value:string,hint:string,tone?:string}){return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-hint">{hint}</div></div>}
function Empty({icon,title,text}:{icon:React.ReactNode,title:string,text:string}){return <div className="empty"><div>{icon}</div><b>{title}</b><span>{text}</span></div>}
export default App
