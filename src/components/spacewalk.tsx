"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { sections } from '@/data/sections';
import type { DeckSources } from './exterior-model';
import type { createSpacewalkScene, SpacewalkReport } from './spacewalk-scene';
import type { SpaceMood } from './use-space-mood';

export function Spacewalk({ onClose, worldRef, mood }: { onClose: () => void; worldRef: RefObject<HTMLDivElement | null>; mood: SpaceMood }) {
  const ref = useRef<HTMLElement>(null), hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ReturnType<typeof createSpacewalkScene> | null>(null);
  const input = useRef(new Set<string>());
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [phase, setPhase] = useState<'sealed'|'launching'|'floating'|'returning'|'docking'>('sealed');
  const [status, setStatus] = useState<'loading'|'ready'|'failed'>('loading');
  const [holding, setHolding] = useState(false);
  const [cameraWide,setCameraWide]=useState(false);
  const [found, setFound] = useState(false);
  const [message, setMessage] = useState('Safety tether connected');
  const readout = useRef<HTMLOutputElement>(null);
  const nearBall = useRef(false);
  useEffect(() => {
    ref.current?.focus({preventScroll:true});
    let cancelled=false;
    const held=input.current;
    const sources:DeckSources={};
    for(const {id} of sections){const svg=worldRef.current?.querySelector<SVGSVGElement>(`a[href="#${id}"] .room-artwork`);if(svg)sources[id]=svg;}
    void import('./spacewalk-scene').then(({createSpacewalkScene})=>{
      if(cancelled||!hostRef.current)return;
      const report=(data:SpacewalkReport)=>{
        if(data.nearBall&&!nearBall.current)setMessage('Lost football nearby · press E to kick.');
        nearBall.current=data.nearBall;
        if(data.returning)setPhase(p=>p==='floating'||p==='launching'?'returning':p);
        if(readout.current)readout.current.textContent=`${data.speed.toFixed(1)} m/s · airlock ${data.distance.toFixed(1)} m`;
      };
      sceneRef.current=createSpacewalkScene(hostRef.current,sources,mood,held,report,()=>{if(!cancelled)setPhase('docking');},()=>{if(!cancelled)setStatus('failed');});
      setStatus('ready');
    }).catch(()=>{if(!cancelled)setStatus('failed');});
    return()=>{cancelled=true;sceneRef.current?.dispose();sceneRef.current=null;held.clear();};
  },[worldRef,mood]);
  const launch=useCallback(()=>{if(status!=='ready'||phase!=='sealed')return;sceneRef.current?.launch();setPhase('launching');setMessage('Gentle thrust · tether secure');},[status,phase]);
  const stopHold=useCallback(()=>{if(holdTimer.current)clearTimeout(holdTimer.current);holdTimer.current=null;setHolding(false);},[]);
  const startHold=useCallback(()=>{if(holdTimer.current||phase!=='sealed'||status!=='ready')return;setHolding(true);holdTimer.current=setTimeout(()=>{holdTimer.current=null;setHolding(false);launch();},1000);},[phase,status,launch]);
  const recall=useCallback(()=>{stopHold();if(phase==='sealed'||status==='failed'){onClose();return;}if(phase==='returning'||phase==='docking')return;input.current.clear();sceneRef.current?.recall();setPhase('returning');setMessage('Tether reeling in · returning to airlock');},[phase,status,onClose,stopHold]);
  const kick=useCallback(()=>{if(sceneRef.current?.kick()){setFound(true);setMessage('Lost football found · a little zero-gravity football.');}else setMessage('Move within 1 m of the football, then press E to kick.');},[]);
  useEffect(()=>{if(phase!=='launching')return;const t=setTimeout(()=>setPhase(p=>p==='launching'?'floating':p),matchMedia('(prefers-reduced-motion: reduce)').matches?0:1000);return()=>clearTimeout(t);},[phase]);
  useEffect(()=>{if(phase!=='docking')return;const t=setTimeout(onClose,matchMedia('(prefers-reduced-motion: reduce)').matches?100:1000);return()=>clearTimeout(t);},[phase,onClose]);
  useEffect(()=>()=>{if(holdTimer.current)clearTimeout(holdTimer.current);},[]);
  useEffect(()=>{
    const held=input.current;
    const down=(event:KeyboardEvent)=>{
      if(event.ctrlKey||event.metaKey||event.altKey||event.target instanceof HTMLInputElement)return;
      const key=event.key.toLowerCase();
      if(key==='escape'||key==='r'){event.preventDefault();recall();return;}
      if(phase==='sealed'&&key==='e'&&!event.repeat){event.preventDefault();startHold();return;}
      if(phase!=='floating')return;
      if(key==='e'&&!event.repeat){event.preventDefault();kick();return;}
      if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','z',' '].includes(key)){event.preventDefault();held.add(key);}
    };
    const up=(event:KeyboardEvent)=>{held.delete(event.key.toLowerCase());if(event.key.toLowerCase()==='e')stopHold();};
    const clear=()=>{held.clear();stopHold();};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
    return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);held.clear();};
  },[phase,recall,startHold,stopHold,kick]);
  const steer=(key:string,event:PointerEvent<HTMLButtonElement>)=>{event.currentTarget.setPointerCapture(event.pointerId);input.current.add(key);};
  const release=(key:string)=>input.current.delete(key);
  return <section ref={ref} className="spacewalk spacewalk-3d" role="dialog" aria-modal="true" aria-label="Airlock spacewalk" tabIndex={-1} data-phase={phase} onKeyDown={event=>{
    if(event.key!=='Tab')return;
    const elements=Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled])')??[]).filter(el=>el.getClientRects().length>0);
    const first=elements[0],last=elements[elements.length-1];
    if(document.activeElement===ref.current){event.preventDefault();(event.shiftKey?last:first)?.focus();}
    else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }}>
    <div ref={hostRef} className="spacewalk-canvas" role="img" aria-label="3D astronaut tethered to the original space station. Drag to orbit; scroll or pinch to zoom." />
    {(phase==='sealed'||phase==='launching'||phase==='docking')&&<div className="spacewalk-hatch" data-opening={phase==='launching'} data-closing={phase==='docking'}><div className="hatch-door hatch-left"/><div className="hatch-door hatch-right"/>{phase==='sealed'&&<div className="airlock-prompt"><span className="spacewalk-eyebrow">EXTRAVEHICULAR ACTIVITY / 01</span><h2>Step outside.</h2><p>Your station, from a different perspective. Drift around its decks in your suit, with a safety tether keeping you connected.</p><p>WASD / arrows steer · Q / Z rise and descend · Space brakes. Drag to look around; pinch or scroll to zoom.</p><button type="button" data-holding={holding} onPointerDown={startHold} onPointerUp={stopHold} onPointerCancel={stopHold} onPointerLeave={stopHold} onClick={event=>{if(event.detail===0)launch();}} disabled={status!=='ready'}>{status==='loading'?'Preparing your suit…':status==='failed'?'3D view unavailable':'Hold E or hold here to step outside'}<span className="ejection-progress"/></button><p className="airlock-hint">R recalls you safely through the airlock.</p></div>}</div>}
    {status==='failed'&&phase!=='sealed'&&<div className="airlock-prompt" role="alert"><h2>Signal interrupted</h2><p>The 3D view is unavailable on this device. Return to the deck to continue exploring.</p><button type="button" onClick={onClose}>Return to station</button></div>}
    <header className="spacewalk-header"><span className="font-pixel text-lg">{phase==='sealed'?'Station airlock':phase==='returning'||phase==='docking'?'Returning to airlock':'Outside the station'}</span><button type="button" className="discovery-return" onClick={recall} disabled={phase==='returning'||phase==='docking'}>Return to station <kbd>R</kbd></button></header>
    {phase==='floating'&&<button type="button" className="spacewalk-camera" onClick={()=>setCameraWide(sceneRef.current?.toggleView()==='station')}>{cameraWide?'Follow astronaut':'Frame station'}</button>}
    {phase!=='sealed'&&<><footer className="spacewalk-hud"><output ref={readout}>0.0 m/s · tether secure</output><p className="desktop-instructions">WASD / arrows steer · Q / Z rise / descend · Space brakes · E kicks · Drag to orbit</p><p role="status">{message}</p>{found&&<span className="font-pixel">Discovery: lost football</span>}</footer><div className="spacewalk-touch" aria-label="Spacewalk touch controls"><div>{[['w','↑'],['a','←'],['s','↓'],['d','→']].map(([key,label])=><button key={key} disabled={phase!=='floating'} type="button" aria-label={`Thrust ${key==='w'?'forward':key==='s'?'back':key==='a'?'left':'right'}`} onPointerDown={event=>steer(key,event)} onPointerUp={()=>release(key)} onPointerCancel={()=>release(key)} onLostPointerCapture={()=>release(key)}>{label}</button>)}</div><div className="spacewalk-altitude">{[['q','Rise'],['z','Descend'],[' ','Brake']].map(([key,label])=><button key={key} disabled={phase!=='floating'} type="button" onPointerDown={event=>steer(key,event)} onPointerUp={()=>release(key)} onPointerCancel={()=>release(key)} onLostPointerCapture={()=>release(key)}>{label}</button>)}<button type="button" disabled={phase!=='floating'} onClick={kick}>Kick</button></div></div></>}
  </section>;
}
