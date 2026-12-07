import axios from 'axios'
export const api = axios.create({baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'})
export type Analysis = {
 id:number; filename:string; created_at:string; duration_seconds:number; sampled_frames:number;
 total_detections:number; unique_vehicles:number; peak_vehicles:number; congestion_level:string;
 vehicle_counts:Record<string,number>; events:{type:string;track_id:number;description:string;confidence:string}[];
 recommendation:{method:string;green_seconds:Record<string,number>;note:string}; count_note?:string;
}
export async function getAnalyses(){return (await api.get<Analysis[]>('/api/analyses')).data}
export async function uploadVideo(file:File,onProgress:(n:number)=>void){
 const form=new FormData(); form.append('video',file)
 return (await api.post<Analysis>('/api/analyses',form,{headers:{'Content-Type':'multipart/form-data'},timeout:0,onUploadProgress:e=>onProgress(Math.round((e.loaded*100)/(e.total||e.loaded)))})).data
}
