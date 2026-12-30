/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  ArrowDown, CalendarClock, Check, ChevronDown, FileText, Hand, Headphones,
  ImagePlus, MessageCircle, Mic, MicOff, MonitorUp, Paperclip, Phone, Plus,
  Search, Send, Smile, Users, Video, VideoOff, X, Clock3, Shield, Pencil,
  Download, PhoneOff, CircleStop, Radio, CalendarDays, Sparkles, Bell, BellRing, Volume2, Copy, Share2, Trash2, UserMinus, UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

type Message = { id:string; channel_id:string; author_id:string; body:string; reply_to:string|null; created_at:string; edited_at:string|null; deleted_at:string|null };
type FileRow = { id:string; message_id:string|null; uploaded_by:string; file_name:string; content_type:string; byte_size:number; created_at:string; content_base64?:string };
type Reaction = { id:string; message_id:string; user_id:string; emoji:string };
type Meeting = { id:string; room_code:string; title:string; agenda:string; scheduled_at:string; created_by:string; status:string; media_mode:"audio"|"video"; created_at:string; started_at:string|null; ended_at:string|null };
type Participant = { id:string; meeting_id:string; user_id:string; joined_at:string; left_at:string|null };
type Signal = { id:string; meeting_id:string; from_user:string; to_user:string|null; kind:string; payload:Record<string,unknown>; created_at:string };
type Profile = { user_id:string; username:string };
type PeerView = { userId:string; stream:MediaStream };
const db = supabase as any;
const EMOJIS = ["👍","❤️","😂","👏","🙏","🎉","👀","💡"];
const QUICK_EMOJIS = ["😀","😂","😍","🙏","👍","🎉","❤️","🔥","👏","🤝"];
const MAX_CALL_PEERS = 5;
const rtcConfig: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }], iceCandidatePoolSize: 10, bundlePolicy: "max-bundle" };

let garrotAudioContext:AudioContext|null=null;
function garrotTone(frequency=880,duration=0.22){
  try{const Ctx=window.AudioContext;if(!Ctx)return;garrotAudioContext??=new Ctx();if(garrotAudioContext.state==="suspended")void garrotAudioContext.resume();const oscillator=garrotAudioContext.createOscillator();const gain=garrotAudioContext.createGain();oscillator.type="sine";oscillator.frequency.value=frequency;gain.gain.setValueAtTime(0.0001,garrotAudioContext.currentTime);gain.gain.exponentialRampToValueAtTime(0.12,garrotAudioContext.currentTime+0.025);gain.gain.exponentialRampToValueAtTime(0.0001,garrotAudioContext.currentTime+duration);oscillator.connect(gain);gain.connect(garrotAudioContext.destination);oscillator.start();oscillator.stop(garrotAudioContext.currentTime+duration+0.03);}catch{/* Audio bloqué avant interaction utilisateur. */}
}
function garrotVibrate(pattern:number|number[]){try{navigator.vibrate?.(pattern);}catch{/* API indisponible sur certains appareils. */}}

function dateLabel(value:string) {
  return new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
}
function timeLabel(value:string) {
  return new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit"}).format(new Date(value));
}
function fileDataUrl(file:File):Promise<string> {
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Lecture du fichier impossible."));reader.readAsDataURL(file);});
}
function vapidKeyBytes(value:string):ArrayBuffer {
  const padded=value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4);
  const raw=window.atob(padded);
  const bytes=new Uint8Array(raw.length);
  for(let index=0;index<raw.length;index++)bytes[index]=raw.charCodeAt(index);
  return bytes.buffer as ArrayBuffer;
}
async function downloadFile(file:FileRow) {
  let payload=file.content_base64;
  if(!payload){
    const result=await db.from("garrot_comm_files").select("content_base64").eq("id",file.id).single();
    if(result.error)throw result.error;
    payload=result.data.content_base64;
  }
  const raw=atob(payload||""); const bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([bytes],{type:file.content_type}));
  const a=document.createElement("a");a.href=url;a.download=file.file_name;a.click();URL.revokeObjectURL(url);
}
function VideoTile({name,stream,muted,local,hand,videoOff,onModerate}:{
  name:string;stream?:MediaStream;muted?:boolean;local?:boolean;hand?:boolean;videoOff?:boolean;onModerate?:()=>void;
}) {
  const ref=useRef<HTMLVideoElement>(null);
  const audioRef=useRef<HTMLAudioElement>(null);
  const showVideo=Boolean(stream?.getVideoTracks().length)&&!videoOff;
  useEffect(()=>{
    const video=ref.current;const audio=audioRef.current;
    if(showVideo&&video&&stream){video.srcObject=stream;void video.play().catch(()=>undefined);if(audio)audio.srcObject=null;}
    else if(audio&&stream){audio.srcObject=stream;void audio.play().catch(()=>undefined);if(video)video.srcObject=null;}
    return()=>{if(video)video.srcObject=null;if(audio)audio.srcObject=null;};
  },[stream,showVideo]);
  return <div className="relative min-h-[150px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b1732]">
    {showVideo?<video ref={ref} autoPlay playsInline muted={muted} className="h-full min-h-[150px] w-full object-cover"/>:<><audio ref={audioRef} autoPlay muted={muted} className="hidden"/><div className="grid min-h-[150px] place-items-center text-white"><div className="grid h-14 w-14 place-items-center rounded-full bg-white/10 text-xl font-bold">{name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div></div></>}
    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8 text-xs font-semibold text-white">
      <span className="truncate">{name}{local?" · Vous":""}</span><span className="flex items-center gap-2">{hand&&<Hand className="h-4 w-4 text-orange-300"/>}{muted&&<MicOff className="h-4 w-4"/>}</span>
    </div>
    {onModerate&&<button type="button" onClick={onModerate} className="absolute right-2 top-2 rounded-lg bg-black/55 px-2 py-1 text-[10px] font-semibold text-white hover:bg-black/80">Couper le micro</button>}
  </div>;
}

export default function GarrotComm() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const displayName = user?.name || user?.email?.split("@")[0] || "Membre du Bureau";
  const [channelId,setChannelId]=useState("");
  const [messages,setMessages]=useState<Message[]>([]);
  const [files,setFiles]=useState<FileRow[]>([]);
  const [reactions,setReactions]=useState<Reaction[]>([]);
  const [profiles,setProfiles]=useState<Profile[]>([]);
  const [meetings,setMeetings]=useState<Meeting[]>([]);
  const [participants,setParticipants]=useState<Participant[]>([]);
  const [draft,setDraft]=useState("");
  const [reply,setReply]=useState<Message|null>(null);
  const [search,setSearch]=useState("");
  const [upload,setUpload]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [tab,setTab]=useState<"chat"|"meetings"|"files">("chat");
  const [scheduleOpen,setScheduleOpen]=useState(false);
  const [editingMeeting,setEditingMeeting]=useState<Meeting|null>(null);
  const [meetingTitle,setMeetingTitle]=useState("");
  const [meetingAgenda,setMeetingAgenda]=useState("");
  const [meetingDate,setMeetingDate]=useState("");
  const [meetingMode,setMeetingMode]=useState<"audio"|"video">("video");
  const [activeMeeting,setActiveMeeting]=useState<Meeting|null>(null);
  const [incomingMeeting,setIncomingMeeting]=useState<Meeting|null>(null);
  const [notificationsEnabled,setNotificationsEnabled]=useState(false);
  const [ringtoneEnabled,setRingtoneEnabled]=useState(false);
  const [localStream,setLocalStream]=useState<MediaStream|null>(null);
  const [remotePeers,setRemotePeers]=useState<PeerView[]>([]);
  const [remoteScreens,setRemoteScreens]=useState<PeerView[]>([]);
  const [micOn,setMicOn]=useState(true);
  const [cameraOn,setCameraOn]=useState(true);
  const [screenOn,setScreenOn]=useState(false);
  const [raised,setRaised]=useState(false);
  const [hands,setHands]=useState<string[]>([]);
  const [locked,setLocked]=useState<{audio:boolean;video:boolean}>({audio:false,video:false});
  const [activity,setActivity]=useState<string[]>([]);
  const [annotation,setAnnotation]=useState(false);
  const [annotationText,setAnnotationText]=useState("");
  const [error,setError]=useState("");
  const peers=useRef<Map<string,RTCPeerConnection>>(new Map());
  const channels=useRef<Map<string,RTCDataChannel>>(new Map());
  const processedSignals=useRef<Set<string>>(new Set());
  const joinSince=useRef<string>("");
  const localStreamRef=useRef<MediaStream|null>(null);
  const screenStreamRef=useRef<MediaStream|null>(null);
  const screenStreamIds=useRef<Set<string>>(new Set());
  const pendingCandidates=useRef<Map<string,RTCIceCandidateInit[]>>(new Map());
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const drawRef=useRef<{active:boolean;points:{x:number;y:number}[]}>({active:false,points:[]});
  const scrollRef=useRef<HTMLDivElement>(null);
  const knownMeetings=useRef<Map<string,string>>(new Map());
  const lastMessageId=useRef<string|null>(null);
  const ringInterval=useRef<number|undefined>(undefined);
  const ringtoneRef=useRef<HTMLAudioElement>(null);
  const autoActivationStarted=useRef(false);
  const handledCallLinks=useRef<Set<string>>(new Set());
  const declinedCallLinks=useRef<Set<string>>(new Set());

  const loadBase=useCallback(async()=>{
    if(!userId)return;
    const [channelRes,meetingRes,profileRes]=await Promise.all([
      db.from("garrot_comm_channels").select("id").eq("slug","bureau-executif").single(),
      db.from("garrot_comm_meetings").select("*").order("scheduled_at",{ascending:false}).limit(30),
      db.rpc("lister_profils_garrot_comm"),
    ]);
    if(channelRes.error)throw channelRes.error;
    setChannelId(channelRes.data.id);
    setMeetings(meetingRes.data??[]);knownMeetings.current=new Map((meetingRes.data??[]).map((m:Meeting)=>[m.id,m.status]));
    if(profileRes.error)throw profileRes.error;
    setProfiles(profileRes.data??[]);
  },[userId]);

  const loadMessages=useCallback(async()=>{
    if(!channelId)return;
    const res=await db.from("garrot_comm_messages").select("*").eq("channel_id",channelId).order("created_at",{ascending:false}).limit(100);
    if(res.error)throw res.error;
    const rows=(res.data??[]).reverse() as Message[];
    const newest=rows.at(-1);
    if(newest&&lastMessageId.current&&newest.id!==lastMessageId.current&&newest.author_id!==userId){garrotTone(660,0.16);window.setTimeout(()=>garrotTone(880,0.18),180);garrotVibrate([120,70,120]);if(document.visibilityState==="hidden"&&"serviceWorker" in navigator&&typeof Notification!=="undefined"&&Notification.permission==="granted"){void navigator.serviceWorker.ready.then(reg=>reg.showNotification("Nouveau message · Garrot_Comm",{body:(profiles.find(p=>p.user_id===newest.author_id)?.username||"Un membre du Bureau")+" : "+newest.body.slice(0,120),icon:"/pwa-icon-192.png",tag:"garrot-comm-message",data:{url:"/be/garrot-comm"}}));}}
    if(newest)lastMessageId.current=newest.id;
    setMessages(rows);
    const ids=rows.map(x=>x.id);
    if(ids.length){
      const [f,r]=await Promise.all([
        db.from("garrot_comm_files").select("id,message_id,uploaded_by,file_name,content_type,byte_size,created_at").in("message_id",ids),
        db.from("garrot_comm_reactions").select("*").in("message_id",ids),
      ]);
      if(!f.error)setFiles(f.data??[]);
      if(!r.error)setReactions(r.data??[]);
    } else {setFiles([]);setReactions([]);}
  },[channelId,userId,profiles]);

  useEffect(()=>{void loadBase().catch(e=>setError(e?.message||"Chargement de Garrot_Comm impossible."));},[loadBase]);
  useEffect(()=>{
    let active=true;
    const verifierAbonnement=async()=>{
      if(typeof Notification==="undefined"||Notification.permission!=="granted"||!("serviceWorker" in navigator)||!("PushManager" in window))return;
      try{
        const registration=await navigator.serviceWorker.ready;
        const subscription=await registration.pushManager.getSubscription();
        if(!subscription){if(active)setNotificationsEnabled(false);return;}
        const {data,error}=await supabase.auth.getSession();
        const accessToken=data.session?.access_token;
        if(error||!accessToken){if(active)setNotificationsEnabled(false);return;}
        const saved=await fetch("/api/push?operation=subscribe",{
          method:"POST",
          headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken},
          body:JSON.stringify({subscription}),
        });
        if(active)setNotificationsEnabled(saved.ok);
      }catch{if(active)setNotificationsEnabled(false);}
    };
    void verifierAbonnement();
    return()=>{active=false;};
  },[]);
  useEffect(()=>{
    if(!("serviceWorker" in navigator))return;
    const recevoirAppelPush=(event:MessageEvent)=>{
      const payload=event.data as {type?:string;meetingId?:string}|undefined;
      if(payload?.type!=="GARROT_INCOMING_CALL"||!payload.meetingId)return;
      void db.from("garrot_comm_meetings").select("*").eq("id",payload.meetingId).eq("status","live").maybeSingle().then((result:any)=>{
        const meeting=result.data as Meeting|null;
        if(!result.error&&meeting&&meeting.created_by!==userId&&!declinedCallLinks.current.has(meeting.id))setIncomingMeeting(meeting);
      });
    };
    navigator.serviceWorker.addEventListener("message",recevoirAppelPush);
    return()=>navigator.serviceWorker.removeEventListener("message",recevoirAppelPush);
  },[userId]);
  useEffect(()=>{
    if(!channelId)return;
    void loadMessages().catch(e=>setError(e?.message||"Chargement des messages impossible."));
    const timer=window.setInterval(()=>{void loadMessages().catch(()=>undefined);void db.from("garrot_comm_meetings").select("*").order("scheduled_at",{ascending:false}).limit(30).then((r:any)=>{if(r.error)return;const rows=(r.data??[]) as Meeting[];for(const m of rows){if(m.status==="live"&&m.created_by!==userId&&knownMeetings.current.get(m.id)!=="live"&&!declinedCallLinks.current.has(m.id)){setIncomingMeeting(m);}knownMeetings.current.set(m.id,m.status);}setMeetings(rows);setIncomingMeeting(current=>current&&!rows.some(m=>m.id===current.id&&m.status==="live")?null:current);});},1800);
    return()=>window.clearInterval(timer);
  },[channelId,loadMessages,userId]);
  useEffect(()=>{scrollRef.current?.scrollTo({top:scrollRef.current.scrollHeight,behavior:"smooth"});},[messages.length]);
  useEffect(()=>{
    if(!roomCode||activeMeeting||!meetings.length)return;
    const target=meetings.find(meeting=>meeting.room_code===roomCode);
    if(target&&!handledCallLinks.current.has(target.id)){handledCallLinks.current.add(target.id);setTab("meetings");void rejoindre(target);}
  },[roomCode,meetings,activeMeeting]);

  const waitingForAnswer=!!activeMeeting&&activeMeeting.created_by===userId&&participants.every(p=>p.user_id===userId);
  useEffect(()=>{
    const audio=ringtoneRef.current;
    const stopAudio=()=>{if(audio){audio.pause();audio.currentTime=0;}};
    const shouldRing=!!incomingMeeting||waitingForAnswer;
    if(!shouldRing){if(ringInterval.current)window.clearInterval(ringInterval.current);ringInterval.current=undefined;stopAudio();garrotVibrate(0);return;}
    if(incomingMeeting&&audio){
      audio.loop=true;audio.currentTime=0;
      void audio.play().then(()=>setRingtoneEnabled(true)).catch(()=>{
        setRingtoneEnabled(false);
        toast.info("La lecture audio automatique est limitée par ce navigateur ; la sonnerie de secours reste active.");
      });
    }else{stopAudio();}
    const pulse=()=>{
      if(!incomingMeeting || !ringtoneEnabled){garrotTone(620,0.34);window.setTimeout(()=>garrotTone(820,0.34),390);}
      garrotVibrate([280,130,280]);
    };
    pulse();ringInterval.current=window.setInterval(pulse,1900);
    return()=>{if(ringInterval.current)window.clearInterval(ringInterval.current);ringInterval.current=undefined;stopAudio();garrotVibrate(0);};
  },[incomingMeeting,waitingForAnswer,ringtoneEnabled]);

  const activerSonnerie=async()=>{
    const audio=ringtoneRef.current;
    if(!audio)return;
    try{
      audio.loop=false;audio.currentTime=0;audio.volume=0.85;
      await audio.play();
      setRingtoneEnabled(true);
      if(incomingMeeting){
        audio.loop=true;
        toast.success("Sonnerie activée. L’appel entrant sonne maintenant.");
        return;
      }
      window.setTimeout(()=>{audio.pause();audio.currentTime=0;audio.loop=true;},650);
      toast.success("Sonnerie d’appel activée sur cet appareil.");
    }catch{
      setRingtoneEnabled(false);
      garrotTone(660,0.24);
      window.setTimeout(()=>garrotTone(880,0.24),260);
      toast.info("Sonnerie de secours activée. La lecture audio directe reste soumise à l’autorisation du navigateur.");
    }
  };
  const activerNotifications=async()=>{
    if(typeof Notification==="undefined"||!("serviceWorker" in navigator)||!("PushManager" in window)){
      toast.error("Les notifications push ne sont pas prises en charge par cet appareil.");
      return;
    }
    try{
      const permission=await Notification.requestPermission();
      if(permission!=="granted"){
        setNotificationsEnabled(false);
        toast.info("Autorisez les notifications dans les réglages de l’appareil.");
        return;
      }
      const registration=await navigator.serviceWorker.ready;
      const keyResponse=await fetch("/api/push?operation=key",{cache:"no-store"});
      if(!keyResponse.ok)throw new Error("La clé de notification est indisponible.");
      const keyData=await keyResponse.json() as {publicKey?:string};
      if(!keyData.publicKey)throw new Error("La clé de notification est manquante.");
      const subscription=await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapidKeyBytes(keyData.publicKey)});
      const {data,error}=await supabase.auth.getSession();
      let accessToken=data.session?.access_token;
      if(error||!accessToken){
        const refreshed=await supabase.auth.refreshSession();
        if(refreshed.error||!refreshed.data.session?.access_token)throw new Error("La session ne peut pas être renouvelée sur cet appareil. Fermez puis rouvrez votre session.");
        accessToken=refreshed.data.session.access_token;
      }
      const envoyerAbonnement=(token:string)=>fetch("/api/push?operation=subscribe",{
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({subscription}),
      });
      let saved=await envoyerAbonnement(accessToken);
      if(saved.status===401){
        const refreshed=await supabase.auth.refreshSession();
        const refreshedToken=refreshed.data.session?.access_token;
        if(refreshed.error||!refreshedToken)throw new Error("La session ne peut pas être renouvelée. Reconnectez-vous.");
        saved=await envoyerAbonnement(refreshedToken);
      }
      if(!saved.ok){
        const detail=await saved.json().catch(()=>({}));
        throw new Error(detail.error||"L’appareil n’a pas pu être enregistré.");
      }
      setNotificationsEnabled(true);
      garrotTone(880,0.16);garrotVibrate([80,50,80]);
      toast.success("Alertes push activées sur cet appareil.");
    }catch(error){
      setNotificationsEnabled(false);
      toast.error(error instanceof Error?error.message:"Activation des alertes impossible.");
    }
  };
  useEffect(()=>{
    // Les navigateurs exigent une première interaction pour autoriser l'audio et les notifications.
    // On utilise cette première interaction pour préparer les deux services sans ajouter d'étape manuelle.
    const activerAuPremierGeste=()=>{
      if(autoActivationStarted.current)return;
      autoActivationStarted.current=true;
      window.removeEventListener("pointerdown",activerAuPremierGeste);
      window.removeEventListener("keydown",activerAuPremierGeste);
      try{
        const AudioContextClass=window.AudioContext;
        if(AudioContextClass){garrotAudioContext??=new AudioContextClass();void garrotAudioContext.resume().then(()=>setRingtoneEnabled(true)).catch(()=>undefined);}
        const audio=ringtoneRef.current;
        if(audio){audio.volume=0;audio.currentTime=0;void audio.play().then(()=>{audio.pause();audio.currentTime=0;audio.volume=0.85;setRingtoneEnabled(true);}).catch(()=>{audio.volume=0.85;});}
      }catch{/* Audio indisponible sur cet appareil. */}
      if(typeof Notification!=="undefined"&&Notification.permission!=="denied"&&"serviceWorker" in navigator&&"PushManager" in window){
        void activerNotifications();
      }
    };
    window.addEventListener("pointerdown",activerAuPremierGeste,{passive:true});
    window.addEventListener("keydown",activerAuPremierGeste);
    return()=>{
      window.removeEventListener("pointerdown",activerAuPremierGeste);
      window.removeEventListener("keydown",activerAuPremierGeste);
    };
  },[]);
  const refuserAppel=()=>{if(incomingMeeting)declinedCallLinks.current.add(incomingMeeting.id);setIncomingMeeting(null);garrotVibrate(0);};

  const profileName=useCallback((id:string)=>id===userId?displayName:(profiles.find(p=>p.user_id===id)?.username||"Membre du Bureau"),[userId,displayName,profiles]);
  const envoyerPush=useCallback(async(payload:{kind:"message"|"call";messageId?:string;meetingId?:string})=>{
    try{
      const {data,error}=await supabase.auth.getSession();
      const accessToken=data.session?.access_token;
      if(error||!accessToken)return;
      const response=await fetch("/api/push?operation=send",{
        method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken},
        body:JSON.stringify(payload),
      });
      if(!response.ok)console.warn("[Garrot_Comm] Notification push non envoyée:",response.status);
    }catch(error){
      console.warn("[Garrot_Comm] Service push indisponible:",error instanceof Error?error.message:"unknown");
    }
  },[]);
  const visibleMessages=useMemo(()=>messages.filter(m=>!search||m.body.toLowerCase().includes(search.toLowerCase())),[messages,search]);
  const upcoming=meetings.filter(m=>m.status==="scheduled"&&new Date(m.scheduled_at).getTime()>Date.now());
  const sharedFiles=files.filter(f=>f.message_id);

  const envoyer=async()=>{
    if(!draft.trim()&&!upload)return;
    if(!channelId||!userId)return;
    setBusy(true);setError("");
    try{
      let fileId:string|undefined;
      if(upload){
        if(upload.size>5*1024*1024)throw new Error("Chaque fichier est limité à 5 Mo.");
        const data=await fileDataUrl(upload);
        const payload=data.split(",")[1]||"";
        const saved=await db.from("garrot_comm_files").insert({uploaded_by:userId,file_name:upload.name,content_type:upload.type||"application/octet-stream",byte_size:upload.size,content_base64:payload}).select("id").single();
        if(saved.error)throw saved.error;
        fileId=saved.data.id;
      }
      const text=draft.trim()||(upload?"Document partagé : "+upload.name:"");
      const inserted=await db.from("garrot_comm_messages").insert({channel_id:channelId,author_id:userId,body:text,reply_to:reply?.id??null}).select("*").single();
      if(inserted.error)throw inserted.error;
      if(fileId){const updated=await db.from("garrot_comm_files").update({message_id:inserted.data.id}).eq("id",fileId);if(updated.error)throw updated.error;}
      void envoyerPush({kind:"message",messageId:inserted.data.id});
      setDraft("");setUpload(null);setReply(null);await loadMessages();
    }catch(e){setError(e instanceof Error?e.message:"Envoi impossible.");}
    finally{setBusy(false);}
  };

  const reagir=async(messageId:string,emoji:string)=>{
    const existing=reactions.find(r=>r.message_id===messageId&&r.user_id===userId&&r.emoji===emoji);
    const result=existing
      ? await db.from("garrot_comm_reactions").delete().eq("id",existing.id)
      : await db.from("garrot_comm_reactions").insert({message_id:messageId,user_id:userId,emoji});
    if(result.error)toast.error(result.error.message);else await loadMessages();
  };

  const creerReunion=async(instant:boolean, mode:"audio"|"video"="video")=>{
    if(!userId)return;
    const title=meetingTitle.trim()||"Échange du Bureau Exécutif";
    const scheduled=instant?new Date().toISOString():new Date(meetingDate).toISOString();
    if(!instant&&(!meetingDate||Number.isNaN(new Date(meetingDate).getTime())))return toast.error("Choisissez une date et une heure.");
    if(editingMeeting&&instant)return toast.error("Terminez la modification avant de lancer un appel.");
    setBusy(true);
    try{
      let meeting:Meeting;
      if(editingMeeting){
        const result=await db.from("garrot_comm_meetings").update({title,agenda:meetingAgenda.trim(),scheduled_at:scheduled,media_mode:mode}).eq("id",editingMeeting.id).eq("created_by",userId).eq("status","scheduled").select("*").single();
        if(result.error)throw result.error;
        meeting=result.data as Meeting;
        toast.success("Programmation mise à jour.");
      }else{
        const result=await db.from("garrot_comm_meetings").insert({title,agenda:meetingAgenda.trim(),scheduled_at:scheduled,created_by:userId,status:instant?"live":"scheduled",media_mode:mode,started_at:instant?new Date().toISOString():null}).select("*").single();
        if(result.error)throw result.error;
        meeting=result.data as Meeting;
      }
      setMeetingTitle("");setMeetingAgenda("");setMeetingDate("");setMeetingMode("video");setScheduleOpen(false);setEditingMeeting(null);
      await loadBase();
      if(instant){await rejoindre(meeting);void envoyerPush({kind:"call",meetingId:meeting.id});}
      else if(!editingMeeting)toast.success("Échange programmé. Le lien commun est prêt à partager.");
    }catch(e){toast.error(e instanceof Error?e.message:"Enregistrement impossible.");}
    finally{setBusy(false);}
  };

  const signal=useCallback(async(kind:string,payload:Record<string,unknown>,toUser:string|null=null)=>{
    if(!activeMeeting||!userId)return;
    const result=await db.from("garrot_comm_signals").insert({meeting_id:activeMeeting.id,from_user:userId,to_user:toUser,kind,payload});
    if(result.error)console.warn("Garrot_Comm signal:",result.error.message);
  },[activeMeeting,userId]);

  const ensurePeer=useCallback((peerId:string)=>{
    const existing=peers.current.get(peerId);if(existing)return existing;
    const pc=new RTCPeerConnection(rtcConfig);
    peers.current.set(peerId,pc);
    const stream=localStreamRef.current;
    stream?.getTracks().forEach(track=>pc.addTrack(track,stream));
    pc.onicecandidate=e=>{if(e.candidate&&activeMeeting)void db.from("garrot_comm_signals").insert({meeting_id:activeMeeting.id,from_user:userId,to_user:peerId,kind:"candidate",payload:{candidate:e.candidate.toJSON()}});};
    pc.ontrack=e=>{const incoming=e.streams[0]??new MediaStream([e.track]);if(e.track.kind==="video"&&screenStreamIds.current.has(incoming.id)){setRemoteScreens(old=>[...old.filter(p=>p.userId!==peerId),{userId:peerId,stream:incoming}]);e.track.onended=()=>setRemoteScreens(old=>old.filter(p=>p.userId!==peerId));return;}setRemotePeers(old=>{const found=old.find(p=>p.userId===peerId);if(found){if(!found.stream.getTracks().some(t=>t.id===e.track.id))found.stream.addTrack(e.track);return [...old];}return [...old,{userId:peerId,stream:incoming}];});};
    pc.ondatachannel=e=>{channels.current.set(peerId,e.channel);};
    pc.onconnectionstatechange=()=>{if(pc.connectionState==="failed"||pc.connectionState==="closed"||pc.connectionState==="disconnected"){setActivity(old=>[...old.slice(-5),profileName(peerId)+" : connexion interrompue"]);}};
    if(userId.localeCompare(peerId)<0){
      const dc=pc.createDataChannel("garrot-comm",{ordered:true});channels.current.set(peerId,dc);
      void pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>db.from("garrot_comm_signals").insert({meeting_id:activeMeeting?.id,from_user:userId,to_user:peerId,kind:"offer",payload:{description:pc.localDescription?.toJSON()}})).catch(e=>console.warn(e));
    }
    return pc;
  },[activeMeeting,userId,profileName]);

  const rejoindre=async(meeting:Meeting)=>{
    if(!userId||activeMeeting)return;
    setError("");
    try{
      const current=await db.from("garrot_comm_participants").select("user_id").eq("meeting_id",meeting.id).is("left_at",null);
      if(current.error)throw current.error;
      if(!(current.data??[]).some((p:any)=>p.user_id===userId)&&(current.data??[]).length>=MAX_CALL_PEERS+1)throw new Error("Cette salle est limitée à 6 participants pour préserver la qualité des appels directs.");
      let media:MediaStream;
      try{media=await navigator.mediaDevices.getUserMedia({audio:true,video:meeting.media_mode!=="audio"});}
      catch{media=await navigator.mediaDevices.getUserMedia({audio:true,video:false});setCameraOn(false);toast.info("Caméra indisponible : vous rejoignez en audio.");}
      processedSignals.current.clear();pendingCandidates.current.clear();screenStreamIds.current.clear();joinSince.current=new Date().toISOString();
      localStreamRef.current=media;setLocalStream(media);setMicOn(true);setCameraOn(media.getVideoTracks().length>0);
      const part=await db.from("garrot_comm_participants").upsert({meeting_id:meeting.id,user_id:userId,left_at:null},{onConflict:"meeting_id,user_id"});
      if(part.error)throw part.error;
      if(meeting.status==="scheduled"){
        const started=await db.from("garrot_comm_meetings").update({status:"live",started_at:new Date().toISOString()}).eq("id",meeting.id);
        if(started.error)throw started.error;
        if(meeting.created_by===userId)void envoyerPush({kind:"call",meetingId:meeting.id});
      }
      setActiveMeeting({...meeting,status:"live"});
      const p=await db.from("garrot_comm_participants").select("*").eq("meeting_id",meeting.id).is("left_at",null);
      if(!p.error)setParticipants(p.data??[]);
      setTab("meetings");
    }catch(e){toast.error(e instanceof Error?e.message:"Impossible de rejoindre la réunion. Vérifiez les autorisations du navigateur.");}
  };

  useEffect(()=>{
    if(!userId||activeMeeting)return;
    const params=new URLSearchParams(window.location.search);
    const callId=params.get("answerCall");
    if(callId&&!handledCallLinks.current.has(callId)){
      const meeting=meetings.find(m=>m.id===callId);
      if(meeting){handledCallLinks.current.add(callId);params.delete("answerCall");window.history.replaceState({}, "", window.location.pathname+(params.toString()?"?"+params.toString():""));void rejoindre(meeting);}
    }
    const declineId=params.get("declineCall");
    if(declineId){declinedCallLinks.current.add(declineId);setIncomingMeeting(current=>current?.id===declineId?null:current);params.delete("declineCall");window.history.replaceState({}, "", window.location.pathname+(params.toString()?"?"+params.toString():""));}
  },[userId,activeMeeting,meetings,rejoindre]);

  useEffect(()=>{
    if(!incomingMeeting)return;
    const params=new URLSearchParams(window.location.search);
    if(params.get("answerCall")===incomingMeeting.id){params.delete("answerCall");window.history.replaceState({}, "", window.location.pathname+(params.toString()?"?"+params.toString():""));setIncomingMeeting(null);void rejoindre(incomingMeeting);}
    else if(params.get("declineCall")===incomingMeeting.id){declinedCallLinks.current.add(incomingMeeting.id);params.delete("declineCall");window.history.replaceState({}, "", window.location.pathname+(params.toString()?"?"+params.toString():""));setIncomingMeeting(null);}
  },[incomingMeeting,rejoindre]);

  useEffect(()=>{
    if(!activeMeeting||!userId)return;
    let active=true;
    const poll=async()=>{
      const [pr,sr]=await Promise.all([
        db.from("garrot_comm_participants").select("*").eq("meeting_id",activeMeeting.id).is("left_at",null),
        db.from("garrot_comm_signals").select("*").eq("meeting_id",activeMeeting.id).gt("created_at",joinSince.current).order("created_at",{ascending:false}).limit(200),
      ]);
      if(!active)return;
      if(!pr.error){
        const list=(pr.data??[]) as Participant[];setParticipants(list);
        for(const p of list)if(p.user_id!==userId)ensurePeer(p.user_id);
      }
      if(!sr.error){
        for(const s of [...((sr.data??[]) as Signal[])].reverse()){
          if(processedSignals.current.has(s.id))continue;
          processedSignals.current.add(s.id);
          if(s.to_user&&s.to_user!==userId)continue;
          if(s.from_user===userId)continue;
          const peerId=s.from_user;
          if(s.kind==="offer"){
            const pc=ensurePeer(peerId);
            try{await pc.setRemoteDescription(new RTCSessionDescription(s.payload.description as RTCSessionDescriptionInit));const queued=pendingCandidates.current.get(peerId)??[];pendingCandidates.current.delete(peerId);for(const candidate of queued)await pc.addIceCandidate(new RTCIceCandidate(candidate));const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await signal("answer",{description:pc.localDescription?.toJSON()},peerId);}catch(e){console.warn("WebRTC offer",e);}
          }else if(s.kind==="answer"){
            const pc=peers.current.get(peerId);if(pc&&pc.signalingState!=="stable")try{await pc.setRemoteDescription(new RTCSessionDescription(s.payload.description as RTCSessionDescriptionInit));const queued=pendingCandidates.current.get(peerId)??[];pendingCandidates.current.delete(peerId);for(const candidate of queued)await pc.addIceCandidate(new RTCIceCandidate(candidate));}catch(e){console.warn(e);}
          }else if(s.kind==="candidate"){
            const pc=ensurePeer(peerId);const candidate=s.payload.candidate as RTCIceCandidateInit;if(pc.remoteDescription)try{await pc.addIceCandidate(new RTCIceCandidate(candidate));}catch{/* Candidate dépassé ou incompatible. */}else pendingCandidates.current.set(peerId,[...(pendingCandidates.current.get(peerId)??[]),candidate]);
          }else if(s.kind==="leave"){
            peers.current.get(peerId)?.close();peers.current.delete(peerId);channels.current.delete(peerId);pendingCandidates.current.delete(peerId);setRemotePeers(old=>old.filter(p=>p.userId!==peerId));setRemoteScreens(old=>old.filter(p=>p.userId!==peerId));
          }else if(s.kind==="moderate"){
            const action=String(s.payload.action||"");
            const muted=s.payload.muted!==false;
            const track=action==="audio"?localStreamRef.current?.getAudioTracks():localStreamRef.current?.getVideoTracks();
            track?.forEach(t=>t.enabled=!muted);
            if(action==="audio"||action==="video")setLocked(old=>({...old,[action]:muted}));
            if(action==="audio")setMicOn(!muted);if(action==="video")setCameraOn(!muted);
            toast.info(profileName(peerId)+(muted?" a coupé votre ":" a réactivé votre ")+(action==="audio"?"micro":"caméra")+".");
          }else if(s.kind==="hand"){
            setHands(old=>s.payload.raised?[...new Set([...old,peerId])]:old.filter(x=>x!==peerId));
          }else if(s.kind==="reaction"){
            setActivity(old=>[...old.slice(-5),profileName(peerId)+" "+String(s.payload.emoji||"👏")]);
          }else if(s.kind==="annotation"){
            const canvas=canvasRef.current;const ctx=canvas?.getContext("2d");
            const points=s.payload.points as {x:number;y:number}[]|undefined;
            if(canvas&&ctx&&points?.length){ctx.strokeStyle=String(s.payload.color||"#f97316");ctx.lineWidth=3;ctx.beginPath();points.forEach((p,i)=>{const x=p.x*canvas.width,y=p.y*canvas.height;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();}
          }else if(s.kind==="screen"){
            const streamId=String(s.payload.streamId||"");
            if(streamId&&s.payload.sharing)screenStreamIds.current.add(streamId);
            if(streamId&&s.payload.stopped){screenStreamIds.current.delete(streamId);setRemoteScreens(old=>old.filter(p=>p.stream.id!==streamId));}
            if(s.payload.renegotiate&&userId.localeCompare(peerId)<0){const pc=ensurePeer(peerId);if(pc.signalingState==="stable")try{const offer=await pc.createOffer();await pc.setLocalDescription(offer);await signal("offer",{description:pc.localDescription?.toJSON()},peerId);}catch(e){console.warn(e);}}
          }
        }
      }
    };
    void poll();
    const timer=window.setInterval(()=>void poll(),1200);
    return()=>{active=false;window.clearInterval(timer);};
  },[activeMeeting,userId,ensurePeer,signal,profileName]);

  const toggleTrack=async(kind:"audio"|"video")=>{
    if(locked[kind])return toast.error("Ce contrôle a été verrouillé par un participant.");
    const tracks=kind==="audio"?localStreamRef.current?.getAudioTracks():localStreamRef.current?.getVideoTracks();
    if(kind==="video"&&!tracks?.length){
      try{
        const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user"},audio:false});
        const track=camera.getVideoTracks()[0];
        if(!track)throw new Error("Caméra introuvable.");
        const stream=localStreamRef.current??new MediaStream();
        stream.addTrack(track);localStreamRef.current=stream;setLocalStream(new MediaStream(stream.getTracks()));
        for(const [peerId,pc] of peers.current){
          const sender=pc.getSenders().find(item=>item.track?.kind==="video");
          if(sender)await sender.replaceTrack(track);else pc.addTrack(track,stream);
          if(userId.localeCompare(peerId)<0&&pc.signalingState==="stable"){
            const offer=await pc.createOffer();await pc.setLocalDescription(offer);
            await signal("offer",{description:pc.localDescription?.toJSON()},peerId);
          }
        }
        setCameraOn(true);return;
      }catch(error){toast.error(error instanceof Error?error.message:"Impossible d’ouvrir la caméra. Vérifiez l’autorisation caméra du navigateur.");return;}
    }
    if(!tracks?.length)return toast.error("Aucun équipement "+(kind==="audio"?"micro":"caméra")+" disponible.");
    const next=!tracks[0].enabled;tracks.forEach(t=>t.enabled=next);
    if(kind==="audio")setMicOn(next);else setCameraOn(next);
  };

  const moderer=async(peerId:string,kind:"audio"|"video",muted=true)=>{
    if(!activeMeeting)return;
    await signal("moderate",{action:kind,muted},peerId);
    setActivity(old=>[...old.slice(-5),(muted?"Coupure":"Réactivation")+" demandée pour "+profileName(peerId)+"."]);
  };
  const quitter=async()=>{
    if(!activeMeeting)return;
    await signal("leave",{});
    await db.from("garrot_comm_participants").update({left_at:new Date().toISOString()}).eq("meeting_id",activeMeeting.id).eq("user_id",userId);
    peers.current.forEach(pc=>pc.close());peers.current.clear();channels.current.clear();pendingCandidates.current.clear();screenStreamIds.current.clear();processedSignals.current.clear();
    localStreamRef.current?.getTracks().forEach(t=>t.stop());localStreamRef.current=null;setLocalStream(null);
    screenStreamRef.current?.getTracks().forEach(t=>t.stop());screenStreamRef.current=null;
    setRemotePeers([]);setRemoteScreens([]);setParticipants([]);setActiveMeeting(null);setScreenOn(false);setRaised(false);setHands([]);setLocked({audio:false,video:false});
  };
  const toggleHand=async()=>{const next=!raised;setRaised(next);await signal("hand",{raised:next});};
  const envoyerReaction=async(emoji:string)=>{await signal("reaction",{emoji});};
  const partagerEcran=async()=>{
    if(!activeMeeting)return;
    try{
      if(screenOn){screenStreamRef.current?.getTracks().forEach(t=>t.stop());return;}
      const screen=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
      screenStreamRef.current=screen;setScreenOn(true);
      const track=screen.getVideoTracks()[0];
      track.onended=()=>{setScreenOn(false);screenStreamRef.current=null;peers.current.forEach((pc,peerId)=>{const sender=pc.getSenders().find(s=>s.track?.id===track.id);if(sender)pc.removeTrack(sender);void signal("screen",{stopped:true,streamId:screen.id,renegotiate:userId.localeCompare(peerId)>0},peerId).then(()=>{if(userId.localeCompare(peerId)<0&&pc.signalingState==="stable")return pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>signal("offer",{description:pc.localDescription?.toJSON()},peerId));});});};
      peers.current.forEach((pc,peerId)=>{
        pc.addTrack(track,screen);
        void signal("screen",{sharing:true,streamId:screen.id,renegotiate:userId.localeCompare(peerId)>0},peerId).then(()=>{
          if(userId.localeCompare(peerId)<0&&pc.signalingState==="stable")return pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>signal("offer",{description:pc.localDescription?.toJSON()},peerId));
        }).catch(()=>undefined);
      });
    }catch(e){toast.error(e instanceof Error?e.message:"Partage d’écran indisponible sur cet appareil.");}
  };

  const pointerDown=(e:React.PointerEvent<HTMLCanvasElement>)=>{
    if(!annotation)return;const c=canvasRef.current;if(!c)return;
    const r=c.getBoundingClientRect();drawRef.current={active:true,points:[{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}]};c.setPointerCapture(e.pointerId);
  };
  const pointerMove=(e:React.PointerEvent<HTMLCanvasElement>)=>{
    if(!annotation||!drawRef.current.active)return;const c=canvasRef.current;const ctx=c?.getContext("2d");if(!c||!ctx)return;
    const r=c.getBoundingClientRect();const p={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};drawRef.current.points.push(p);
    const points=drawRef.current.points;ctx.strokeStyle="#f97316";ctx.lineWidth=3;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(points[points.length-2].x*c.width,points[points.length-2].y*c.height);ctx.lineTo(p.x*c.width,p.y*c.height);ctx.stroke();
  };
  const pointerUp=async()=>{if(!drawRef.current.active)return;drawRef.current.active=false;const points=drawRef.current.points;await signal("annotation",{points,color:"#f97316"});};
  const nettoyerTableau=()=>{const c=canvasRef.current;c?.getContext("2d")?.clearRect(0,0,c.width,c.height);};

  const finirReunion=async()=>{
    if(!activeMeeting)return;
    if(activeMeeting.created_by!==userId)return toast.error("Seul l’organisateur peut clôturer cet échange.");
    const result=await db.from("garrot_comm_meetings").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",activeMeeting.id).eq("created_by",userId);
    if(result.error)return toast.error("Impossible de clôturer cet échange : "+result.error.message);
    await quitter();await loadBase();
  };
  const lienEchange=(meeting:Meeting)=>window.location.origin+"/c/"+meeting.room_code;
  const partagerLien=async(meeting:Meeting)=>{
    const url=lienEchange(meeting);
    try{if(navigator.share)await navigator.share({title:meeting.title,text:"Rejoindre l’échange LE GARROT",url});else{await navigator.clipboard.writeText(url);toast.success("Lien copié.");}}
    catch(error){if(error instanceof Error&&error.name!=="AbortError")toast.error("Impossible de partager le lien.");}
  };
  const supprimerReunion=async(meeting:Meeting)=>{
    if(meeting.created_by!==userId)return toast.error("Seul l’organisateur peut supprimer cette programmation.");
    if(!window.confirm("Supprimer définitivement cette programmation et son historique d’appel ?"))return;
    const result=await db.from("garrot_comm_meetings").delete().eq("id",meeting.id).eq("created_by",userId);
    if(result.error)return toast.error("Suppression impossible : "+result.error.message);
    setMeetings(old=>old.filter(item=>item.id!==meeting.id));toast.success("Programmation supprimée.");
  };
  const retirerParticipant=async(participant:Participant)=>{
    if(!activeMeeting||activeMeeting.created_by!==userId||participant.user_id===userId)return;
    const result=await db.rpc("garrot_comm_remove_participant",{_meeting_id:activeMeeting.id,_user_id:participant.user_id});
    if(result.error)return toast.error("Impossible de retirer ce participant : "+result.error.message);
    peers.current.get(participant.user_id)?.close();peers.current.delete(participant.user_id);
    setRemotePeers(old=>old.filter(peer=>peer.userId!==participant.user_id));
    setParticipants(old=>old.filter(item=>item.user_id!==participant.user_id));
    toast.success(profileName(participant.user_id)+" a été retiré de l’appel.");
  };

  const editMessage=async(message:Message)=>{
    const body=window.prompt("Modifier le message :",message.body);if(body===null||!body.trim())return;
    const result=await db.from("garrot_comm_messages").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",message.id).eq("author_id",userId);
    if(result.error)toast.error(result.error.message);else await loadMessages();
  };

  return <BureauAppLayout>
    <audio ref={ringtoneRef} src="/garrot-ringtone.mp3" preload="auto" loop className="hidden" aria-hidden="true" />
    {incomingMeeting&&<div className="fixed inset-0 z-[120] grid place-items-center bg-[#06132e]/85 p-4 backdrop-blur-md"><div className="w-full max-w-sm rounded-[2rem] border border-white/15 bg-[#10275a] p-7 text-center text-white shadow-2xl"><div className="mx-auto grid h-20 w-20 animate-pulse place-items-center rounded-full bg-orange-500 shadow-lg shadow-orange-500/40"><Phone className="h-9 w-9"/></div><p className="mt-5 text-[11px] font-extrabold uppercase tracking-[.22em] text-orange-300">Appel entrant · LE GARROT</p><h2 className="mt-2 text-2xl font-extrabold">{profileName(incomingMeeting.created_by)} vous appelle</h2><p className="mt-2 text-sm text-blue-100">{incomingMeeting.title} · {incomingMeeting.media_mode==="audio"?"Appel audio":"Appel vidéo"}</p><p className="mt-1 text-xs text-blue-200">Le téléphone sonne jusqu’à votre réponse ou votre refus.</p><div className="mt-7 grid grid-cols-2 gap-3"><Button variant="destructive" onClick={refuserAppel} className="h-12 rounded-xl"><PhoneOff className="mr-2 h-4 w-4"/> Refuser</Button><Button onClick={()=>{if(incomingMeeting){const m=incomingMeeting;setIncomingMeeting(null);void rejoindre(m);}}} className="h-12 rounded-xl bg-emerald-500 hover:bg-emerald-600"><Phone className="mr-2 h-4 w-4"/> Répondre</Button></div></div></div>}
    <div className="flex h-[calc(100dvh-68px-80px)] min-h-0 flex-col overflow-hidden bg-[#f4f6fa] lg:h-[calc(100dvh-68px)]">
      <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 sm:px-7 sm:py-3">
        <div className="mx-auto flex max-w-[1500px] flex-row items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#10275a] text-white shadow-lg shadow-blue-950/15 sm:h-12 sm:w-12 sm:rounded-2xl"><MessageCircle className="h-5 w-5 sm:h-6 sm:w-6"/></div><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-orange-600 sm:text-[11px] sm:tracking-[.2em]">LE GARROT - v2.0</p><h1 className="text-xl font-extrabold leading-tight tracking-tight text-[#10275a] sm:text-2xl">Garrot_Comm</h1></div></div>
          <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1 sm:gap-2">
            <Button type="button" variant="outline" onClick={()=>void activerSonnerie()} aria-label={ringtoneEnabled?"Sonnerie activée":"Activer la sonnerie"} title={ringtoneEnabled?"Sonnerie activée":"Activer la sonnerie"} aria-pressed={ringtoneEnabled} className="h-9 w-9 shrink-0 border-orange-200 p-0 text-orange-700 sm:h-10 sm:w-auto sm:px-3"><Volume2 className="h-4 w-4"/><span className="sr-only sm:not-sr-only sm:ml-2">{ringtoneEnabled?"Sonnerie activée":"Activer la sonnerie"}</span></Button>
            <Button type="button" variant="outline" onClick={()=>void activerNotifications()} aria-label={notificationsEnabled?"Alertes activées":"Activer les alertes"} title={notificationsEnabled?"Alertes activées":"Activer les alertes"} aria-pressed={notificationsEnabled} className="h-9 w-9 shrink-0 border-orange-200 p-0 text-orange-700 sm:h-10 sm:w-auto sm:px-3">{notificationsEnabled?<BellRing className="h-4 w-4"/>:<Bell className="h-4 w-4"/>}<span className="sr-only sm:not-sr-only sm:ml-2">{notificationsEnabled?"Alertes activées":"Activer les alertes"}</span></Button>
            <Button onClick={()=>{setTab("meetings");setScheduleOpen(true);}} className="h-9 shrink-0 whitespace-nowrap bg-orange-500 px-2.5 text-white hover:bg-orange-600 sm:h-10 sm:px-3"><CalendarClock className="mr-1.5 h-4 w-4"/> Programmer</Button>
            <Button onClick={()=>void creerReunion(true,"audio")} variant="outline" className="hidden border-[#10275a] text-[#10275a] md:inline-flex"><Phone className="mr-2 h-4 w-4"/> Appel audio</Button>
            <Button onClick={()=>void creerReunion(true,"video")} className="hidden bg-[#10275a] text-white hover:bg-[#183a78] md:inline-flex"><Video className="mr-2 h-4 w-4"/> Appel vidéo</Button>
          </div>
        </div>
      </div>
      <div className="mx-auto grid min-h-0 w-full max-w-[1500px] flex-1 gap-2 overflow-hidden p-2 sm:gap-3 sm:p-4 xl:grid-cols-[minmax(0,1fr)_350px]">
        <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex min-h-[52px] flex-nowrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 sm:px-4 sm:py-3">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {(["chat","meetings","files"] as const).map(t=><button key={t} type="button" onClick={()=>setTab(t)} className={"rounded-lg px-3 py-2 text-xs font-bold transition "+(tab===t?"bg-white text-[#10275a] shadow-sm":"text-slate-500 hover:text-slate-800")}>{t==="chat"?"Discussion":t==="meetings"?"Réunions":"Documents"}</button>)}
            </div>
            {tab==="chat"&&<div className="relative w-[min(42%,13rem)] shrink-0 sm:w-56"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher…" className="h-9 pl-8 text-xs"/></div>}
          </div>

          {activeMeeting&&<div className="shrink-0 border-b border-slate-200 bg-[#0b1732] p-3 text-white xl:hidden"><div className="mb-2 flex items-center justify-between gap-2"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">En direct</p><p className="truncate text-sm font-bold">{activeMeeting.title}</p></div><span className="rounded-full bg-emerald-500/20 px-2 py-1 text-[10px]">{participants.length} connecté(s)</span></div><div className="grid grid-cols-2 gap-2"><VideoTile name={displayName} stream={localStream??undefined} muted local videoOff={!cameraOn}/>{remotePeers.map(p=><VideoTile key={p.userId} name={profileName(p.userId)} stream={p.stream} videoOff={!p.stream.getVideoTracks().length}/>)}</div><div className="mt-2 flex flex-wrap justify-center gap-2"><button type="button" onClick={()=>void toggleTrack("audio")} aria-label="Microphone" className={"grid h-10 w-10 place-items-center rounded-xl "+(micOn?"bg-white/15":"bg-red-500")}>{micOn?<Mic className="h-4 w-4"/>:<MicOff className="h-4 w-4"/>}</button><button type="button" onClick={()=>void toggleTrack("video")} aria-label="Caméra" className={"grid h-10 w-10 place-items-center rounded-xl "+(cameraOn?"bg-white/15":"bg-red-500")}>{cameraOn?<Video className="h-4 w-4"/>:<VideoOff className="h-4 w-4"/>}</button>{activeMeeting.created_by===userId&&<button type="button" onClick={()=>void envoyerPush({kind:"call",meetingId:activeMeeting.id})} aria-label="Inviter d’autres participants" className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500"><UserPlus className="h-4 w-4"/></button>}<button type="button" onClick={()=>void quitter()} aria-label="Quitter l’appel" className="grid h-10 w-10 place-items-center rounded-xl bg-red-600"><PhoneOff className="h-4 w-4"/></button></div>{activeMeeting.created_by===userId&&participants.filter(p=>p.user_id!==userId).map(p=><div key={p.user_id} className="mt-2 flex items-center justify-between rounded-lg bg-white/10 px-3 py-2 text-xs"><span>{profileName(p.user_id)}</span><button type="button" onClick={()=>void retirerParticipant(p)} aria-label={"Retirer "+profileName(p.user_id)} className="text-red-200"><UserMinus className="h-4 w-4"/></button></div>)}</div>}
          {tab==="chat"&&<>
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-[#10275a] to-[#1b3e79] px-3 py-2 text-white sm:gap-3 sm:px-4 sm:py-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 sm:h-10 sm:w-10"><Users className="h-4 w-4 sm:h-5 sm:w-5"/></div><div className="min-w-0 flex-1"><h2 className="text-sm font-bold sm:text-base">Groupe · Bureau Exécutif</h2></div><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] sm:px-3 sm:text-[11px]">{profiles.length} comptes</span></div>
            <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#f8f9fc] p-3 sm:space-y-4 sm:p-5">
              {visibleMessages.length===0&&<div className="grid min-h-full place-items-center text-center"><div><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#10275a]"><MessageCircle className="h-7 w-7"/></div><h3 className="mt-4 font-bold text-[#10275a]">La conversation commence ici</h3><p className="mt-1 text-sm text-slate-500">Partagez une information avec le Bureau Exécutif.</p></div></div>}
              {visibleMessages.map(m=>{
                const own=m.author_id===userId;const messageFiles=files.filter(f=>f.message_id===m.id);const messageReactions=reactions.filter(r=>r.message_id===m.id);
                const replied=messages.find(x=>x.id===m.reply_to);
                return <div key={m.id} className={"flex "+(own?"justify-end":"justify-start")}><div className={"max-w-[min(92%,680px)] rounded-2xl px-4 py-3 shadow-sm "+(own?"rounded-br-md bg-[#10275a] text-white":"rounded-bl-md border border-slate-200 bg-white text-slate-800")}>
                  <div className={"mb-1 flex items-center gap-2 text-[11px] "+(own?"text-blue-100":"text-slate-400")}><span className="font-bold">{own?"Vous":profileName(m.author_id)}</span><span>·</span><span>{timeLabel(m.created_at)}</span>{m.edited_at&&<span>· modifié</span>}</div>
                  {replied&&<div className={"mb-2 rounded-lg border-l-2 px-2 py-1 text-xs "+(own?"border-orange-300 bg-white/10 text-blue-100":"border-orange-400 bg-slate-50 text-slate-500")}>Réponse à {profileName(replied.author_id)} : {replied.body.slice(0,110)}</div>}
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.deleted_at?"Message supprimé":m.body}</p>
                  {messageFiles.map(f=><button key={f.id} type="button" onClick={()=>void downloadFile(f).catch(e=>toast.error(e.message||"Téléchargement impossible."))} className={"mt-2 flex max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-left "+(own?"border-white/20 bg-white/10 hover:bg-white/15":"border-slate-200 bg-slate-50 hover:bg-slate-100")}><FileText className="h-5 w-5 shrink-0"/><span className="min-w-0"><span className="block max-w-[240px] truncate text-xs font-semibold">{f.file_name}</span><span className={"text-[10px] "+(own?"text-blue-100":"text-slate-400")}>{(f.byte_size/1024).toFixed(0)} Ko · Télécharger</span></span><Download className="ml-2 h-4 w-4"/></button>)}
                  <div className="mt-2 flex flex-wrap items-center gap-1">{EMOJIS.map(emoji=>{const count=messageReactions.filter(r=>r.emoji===emoji).length;const selected=messageReactions.some(r=>r.emoji===emoji&&r.user_id===userId);return count>0?<button key={emoji} type="button" onClick={()=>void reagir(m.id,emoji)} className={"rounded-full px-2 py-1 text-xs "+(selected?"bg-orange-400/30":"bg-slate-100/15")}>{emoji} {count}</button>:null;})}
                    <button type="button" onClick={()=>setReply(m)} className={"ml-1 text-[10px] underline "+(own?"text-blue-100":"text-slate-400")}>Répondre</button>{own&&<button type="button" onClick={()=>void editMessage(m)} className={"text-[10px] underline "+(own?"text-blue-100":"text-slate-400")}>Modifier</button>}
                    <div className="group relative"><button type="button" aria-label="Réagir" className={"px-1 text-xs "+(own?"text-blue-100":"text-slate-400")}><Smile className="h-3.5 w-3.5"/></button><div className="absolute bottom-full left-0 z-20 hidden gap-1 rounded-xl border bg-white p-2 shadow-xl group-hover:flex">{EMOJIS.map(e=><button key={e} onClick={()=>void reagir(m.id,e)} className="rounded p-1 hover:bg-slate-100">{e}</button>)}</div></div>
                  </div>
                </div></div>;
              })}
            </div>
            {reply&&<div className="flex items-center justify-between border-t border-slate-100 bg-orange-50 px-4 py-2 text-xs"><span>Réponse à <b>{profileName(reply.author_id)}</b> : {reply.body.slice(0,90)}</span><button type="button" onClick={()=>setReply(null)} aria-label="Annuler la réponse"><X className="h-4 w-4"/></button></div>}
            {upload&&<div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs"><span className="truncate">Fichier prêt : <b>{upload.name}</b> · {(upload.size/1024).toFixed(0)} Ko</span><button type="button" onClick={()=>setUpload(null)}><X className="h-4 w-4"/></button></div>}
            <div className="sticky bottom-0 z-20 shrink-0 border-t border-slate-200 bg-white p-2.5 pb-[calc(env(safe-area-inset-bottom)+10px)] shadow-[0_-8px_20px_rgba(15,23,42,0.06)] sm:p-4">
              {error&&<p role="alert" className="mb-2 text-xs text-red-600">{error}</p>}
              <div className="flex items-end gap-2">
                <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50" title="Joindre un document">
                  <Paperclip className="h-4 w-4"/>
                  <input type="file" className="hidden" onChange={e=>setUpload(e.target.files?.[0]??null)} />
                </label>
                <Textarea aria-label="Saisir votre message" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void envoyer();}}} placeholder="Saisir votre message ici…" rows={2} className="min-h-[48px] max-h-32 min-w-0 flex-1 resize-y rounded-xl border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400"/>
                <Button type="button" aria-label="Envoyer le message" title="Envoyer le message" disabled={busy||(!draft.trim()&&!upload)} onClick={()=>void envoyer()} className="h-11 w-11 shrink-0 bg-orange-500 px-0 hover:bg-orange-600"><Send className="h-4 w-4"/></Button>
              </div>
            </div>
          </>}

          {tab==="meetings"&&<div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-[#10275a]">Appels et réunions</h2><p className="text-xs text-slate-500">Un même espace pour tous les échanges.</p></div><Button size="sm" variant="outline" onClick={()=>{setEditingMeeting(null);setMeetingTitle("");setMeetingAgenda("");setMeetingDate("");setScheduleOpen(v=>!v);}}><CalendarClock className="mr-1 h-4 w-4"/> Programmer</Button></div><div className="flex flex-wrap gap-2"><Button onClick={()=>void creerReunion(true,"audio")} variant="outline" className="border-[#10275a] text-[#10275a]"><Phone className="mr-2 h-4 w-4"/> Appel audio</Button><Button onClick={()=>void creerReunion(true,"video")} className="bg-[#10275a] text-white"><Video className="mr-2 h-4 w-4"/> Appel vidéo</Button></div>
            {scheduleOpen&&<div className="grid gap-3 rounded-2xl border border-orange-200 bg-orange-50/60 p-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-xs font-bold text-slate-600">Objet</label><Input value={meetingTitle} onChange={e=>setMeetingTitle(e.target.value)} placeholder="Échange du Bureau Exécutif"/></div><div><label className="mb-1 block text-xs font-bold text-slate-600">Date et heure</label><Input type="datetime-local" value={meetingDate} onChange={e=>setMeetingDate(e.target.value)}/></div><div><label className="mb-1 block text-xs font-bold text-slate-600">Mode</label><select value={meetingMode} onChange={e=>setMeetingMode(e.target.value as "audio"|"video")} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"><option value="video">Audio et vidéo</option><option value="audio">Audio uniquement</option></select></div><div className="sm:col-span-2"><label className="mb-1 block text-xs font-bold text-slate-600">Ordre du jour</label><Input value={meetingAgenda} onChange={e=>setMeetingAgenda(e.target.value)} placeholder="Points à traiter (facultatif)"/></div><div className="flex justify-end gap-2 sm:col-span-2"><Button variant="ghost" onClick={()=>{setScheduleOpen(false);setEditingMeeting(null);setMeetingTitle("");setMeetingAgenda("");setMeetingDate("");}}>Annuler</Button><Button disabled={busy} onClick={()=>void creerReunion(false,meetingMode)} className="bg-[#10275a]">{editingMeeting?"Enregistrer les modifications":"Programmer"}</Button></div></div>}
            <div className="space-y-3">{meetings.filter(m=>m.status!=="cancelled").map(m=><div key={m.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 p-3 sm:p-4"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#10275a]"><CalendarDays className="h-5 w-5"/></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-800">{m.title}</h3><span className={"rounded-full px-2 py-1 text-[10px] font-bold "+(m.status==="live"?"bg-emerald-100 text-emerald-700":m.status==="ended"?"bg-slate-100 text-slate-500":"bg-orange-50 text-orange-700")}>{m.status==="live"?"En cours":m.status==="ended"?"Terminée":"Programmée"}</span></div><p className="mt-1 text-xs text-slate-500">{dateLabel(m.scheduled_at)} · {profileName(m.created_by)}</p>{m.agenda&&<p className="mt-1 text-xs text-slate-500">{m.agenda}</p>}<button type="button" onClick={()=>void partagerLien(m)} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#10275a]"><Share2 className="h-3 w-3"/> Partager le lien court</button></div><div className="flex flex-wrap items-center gap-1">{m.status!=="ended"&&<Button size="sm" onClick={()=>void rejoindre(m)} disabled={!!activeMeeting} className="bg-[#10275a]">{m.status==="live"?"Rejoindre":"Participer"}</Button>}{m.created_by===userId&&m.status==="scheduled"&&<><Button size="icon" variant="outline" aria-label="Modifier" onClick={()=>{setEditingMeeting(m);setMeetingTitle(m.title);setMeetingAgenda(m.agenda);setMeetingDate(new Date(new Date(m.scheduled_at).getTime()-new Date(m.scheduled_at).getTimezoneOffset()*60000).toISOString().slice(0,16));setMeetingMode(m.media_mode);setScheduleOpen(true);}}><Pencil className="h-4 w-4"/></Button><Button size="icon" variant="destructive" aria-label="Supprimer" onClick={()=>void supprimerReunion(m)}><Trash2 className="h-4 w-4"/></Button></>}{m.created_by===userId&&m.status==="ended"&&<Button size="icon" variant="destructive" aria-label="Supprimer" onClick={()=>void supprimerReunion(m)}><Trash2 className="h-4 w-4"/></Button>}</div></div>)}
            {meetings.length===0&&<div className="rounded-2xl border border-dashed p-10 text-center"><CalendarClock className="mx-auto h-8 w-8 text-slate-300"/><p className="mt-3 font-semibold text-slate-600">Aucune réunion enregistrée</p></div>}</div>

          </div>}

          {tab==="files"&&<div className="p-4 sm:p-5"><h2 className="font-bold text-[#10275a]">Documents partagés</h2><div className="grid gap-2 sm:grid-cols-2">{sharedFiles.map(f=><button key={f.id} type="button" onClick={()=>downloadFile(f)} className="flex items-center gap-3 rounded-xl border p-3 text-left hover:border-orange-300 hover:bg-orange-50/40"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#10275a]"><FileText className="h-5 w-5"/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-700">{f.file_name}</p><p className="text-[11px] text-slate-400">{(f.byte_size/1024).toFixed(0)} Ko · {dateLabel(f.created_at)}</p></div><Download className="h-4 w-4 text-slate-400"/></button>)}</div>{sharedFiles.length===0&&<p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-400">Aucun document partagé pour le moment.</p>}</div>}
        </section>

        <aside className="hidden space-y-4 xl:block">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b px-4 py-3"><div><h2 className="font-bold text-[#10275a]">Réunion en direct</h2><p className="text-[11px] text-slate-400">{activeMeeting?activeMeeting.title:"Aucune réunion active"}</p></div><span className={"rounded-full px-2 py-1 text-[10px] font-bold "+(activeMeeting?"bg-emerald-100 text-emerald-700":"bg-slate-100 text-slate-500")}>{activeMeeting?"EN DIRECT":"HORS LIGNE"}</span></div>
            {activeMeeting?<div className="space-y-3 bg-[#0b1732] p-3">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center"><p className="text-xs font-bold text-white">{waitingForAnswer?"Appel sortant · vous appelez le Bureau Exécutif":activeMeeting.created_by===userId?"Appel lancé par vous · Bureau Exécutif":"Appel de "+profileName(activeMeeting.created_by)}</p><p className="mt-1 text-[10px] text-blue-200">{waitingForAnswer?"Sonnerie en cours · en attente de réponse":participants.length+" participant(s) connecté(s)"}</p></div>
              <div className="grid grid-cols-2 gap-2"><VideoTile name={displayName} stream={localStream??undefined} muted local videoOff={!cameraOn} hand={raised}/>{remotePeers.map(p=><VideoTile key={p.userId} name={profileName(p.userId)} stream={p.stream} videoOff={!p.stream.getVideoTracks().length} hand={hands.includes(p.userId)} onModerate={()=>void moderer(p.userId,"audio")}/>)}{screenOn&&screenStreamRef.current&&<VideoTile name="Votre écran partagé" stream={screenStreamRef.current} muted local/>}{remoteScreens.map(p=><VideoTile key={"screen-"+p.userId} name={profileName(p.userId)+" · Écran partagé"} stream={p.stream}/>) }</div>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={()=>toggleTrack("audio")} className={"grid h-10 w-10 place-items-center rounded-xl "+(micOn?"bg-white/15 text-white":"bg-red-500 text-white")} title="Microphone">{micOn?<Mic className="h-4 w-4"/>:<MicOff className="h-4 w-4"/>}</button>
                <button type="button" onClick={()=>void toggleTrack("video")} className={"grid h-10 w-10 place-items-center rounded-xl "+(cameraOn?"bg-white/15 text-white":"bg-red-500 text-white")} title="Caméra">{cameraOn?<Video className="h-4 w-4"/>:<VideoOff className="h-4 w-4"/>}</button>
                {activeMeeting.created_by===userId&&<button type="button" onClick={()=>void envoyerPush({kind:"call",meetingId:activeMeeting.id})} className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500 text-white" title="Inviter d’autres participants"><UserPlus className="h-4 w-4"/></button>}
                <button type="button" onClick={()=>void partagerEcran()} className={"grid h-10 w-10 place-items-center rounded-xl "+(screenOn?"bg-orange-500 text-white":"bg-white/15 text-white")} title="Partager l’écran"><MonitorUp className="h-4 w-4"/></button>
                <button type="button" onClick={()=>void toggleHand()} className={"grid h-10 w-10 place-items-center rounded-xl "+(raised?"bg-orange-500 text-white":"bg-white/15 text-white")} title="Lever la main"><Hand className="h-4 w-4"/></button>
                <button type="button" onClick={()=>setAnnotation(v=>!v)} className={"grid h-10 w-10 place-items-center rounded-xl "+(annotation?"bg-orange-500 text-white":"bg-white/15 text-white")} title="Annoter"><Pencil className="h-4 w-4"/></button>
                <button type="button" onClick={()=>void quitter()} className="grid h-10 w-10 place-items-center rounded-xl bg-red-600 text-white" title="Quitter"><PhoneOff className="h-4 w-4"/></button>
              </div>
              <div className="rounded-xl bg-white/5 p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold text-white">Réactions rapides</span><span className="text-[10px] text-blue-200">{participants.length} connecté(s)</span></div><div className="flex flex-wrap gap-1">{QUICK_EMOJIS.map(e=><button key={e} onClick={()=>void envoyerReaction(e)} className="rounded-lg bg-white/10 px-2 py-1.5 text-base hover:bg-white/20">{e}</button>)}</div></div>
              <div className="rounded-xl bg-white/5 p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold text-white">Tableau d’annotation partagé</span><button type="button" onClick={nettoyerTableau} className="text-[10px] text-blue-200">Effacer ici</button></div><canvas ref={canvasRef} width={640} height={280} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>void pointerUp()} onPointerCancel={()=>void pointerUp()} className={"h-28 w-full rounded-lg bg-white touch-none "+(annotation?"cursor-crosshair":"cursor-default")}/></div>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>participants.filter(p=>p.user_id!==userId).forEach(p=>void moderer(p.user_id,"audio",true))} className="rounded-lg bg-red-500/20 px-2 py-1.5 text-[10px] font-bold text-red-100">Couper tous les micros</button><button type="button" onClick={()=>participants.filter(p=>p.user_id!==userId).forEach(p=>void moderer(p.user_id,"video",true))} className="rounded-lg bg-red-500/20 px-2 py-1.5 text-[10px] font-bold text-red-100">Couper toutes les caméras</button><button type="button" onClick={()=>participants.filter(p=>p.user_id!==userId).forEach(p=>void moderer(p.user_id,"audio",false))} className="rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[10px] font-bold text-emerald-100">Réactiver les micros</button></div><div className="space-y-2">{participants.filter(p=>p.user_id!==userId).map(p=><div key={p.user_id} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2"><span className="truncate text-xs text-white">{profileName(p.user_id)}</span><div className="flex gap-1"><button type="button" onClick={()=>void moderer(p.user_id,"audio")} className="rounded-md bg-white/10 p-1.5 text-white" title="Couper le micro"><MicOff className="h-3.5 w-3.5"/></button><button type="button" onClick={()=>void moderer(p.user_id,"video") } className="rounded-md bg-white/10 p-1.5 text-white" title="Couper la caméra"><VideoOff className="h-3.5 w-3.5"/></button></div></div>)}</div>
              {activeMeeting.created_by===userId&&<Button size="sm" variant="destructive" onClick={()=>void finirReunion()} className="w-full"><CircleStop className="mr-2 h-4 w-4"/> Clôturer la réunion</Button>}
              {activity.length>0&&<div className="space-y-1 text-[10px] text-blue-100">{activity.slice(-3).map((a,i)=><p key={i}>{a}</p>)}</div>}
            </div>:<div className="p-5 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#10275a]"><Headphones className="h-7 w-7"/></div><p className="mt-3 text-sm font-semibold text-slate-700">Échangez en direct</p><p className="mt-1 text-xs leading-relaxed text-slate-500">Les commandes d’appel audio et vidéo sont disponibles une seule fois dans l’en-tête de Garrot_Comm.</p></div>}
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold text-[#10275a]">À venir</h2><button type="button" onClick={()=>setTab("meetings")} className="text-xs font-semibold text-orange-600">Tout voir</button></div>{upcoming.slice(0,3).map(m=><div key={m.id} className="border-t border-slate-100 py-3 first:border-0 first:pt-0"><p className="text-sm font-semibold text-slate-700">{m.title}</p><p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400"><Clock3 className="h-3 w-3"/>{dateLabel(m.scheduled_at)}</p></div>)}{upcoming.length===0&&<p className="text-xs text-slate-400">Aucune réunion programmée.</p>}</section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><h2 className="font-bold text-[#10275a]">Espace du Bureau</h2><div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-blue-50 p-3"><p className="text-xl font-extrabold text-[#10275a]">{messages.length}</p><p className="text-[10px] text-slate-500">Messages chargés</p></div><div className="rounded-xl bg-orange-50 p-3"><p className="text-xl font-extrabold text-orange-700">{sharedFiles.length}</p><p className="text-[10px] text-slate-500">Documents partagés</p></div></div></section>
        </aside>
      </div>
    </div>
  </BureauAppLayout>;
}
