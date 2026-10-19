'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, MoveUpRight, Pause, Play } from 'lucide-react';
import { createRunner, type Runner } from '../lib/runner';
import videoClip from '../public/frames-video/manifest.json';
const originalFrames = Array.from({ length: 6 }, (_, i) => `/frames/run-${String(i + 1).padStart(2, '0')}.png`);
const originalPhases = ['Reach', 'Contact', 'Push off', 'Reach', 'Contact', 'Push off'];
const videoFrames = videoClip.frames.map((f) => '/frames-video/' + f.file);
export default function Home() {
  const [source, setSource] = useState<'film' | 'original'>('film');
  const isFilm = source === 'film';
  const frames = isFilm ? videoFrames : originalFrames;
  const keyFrames = isFilm ? videoClip.keyFrames : [0, 1, 2, 3, 4, 5];
  const phases = isFilm ? ['Contact', 'Push off', 'Flight', 'Contact', 'Push off', 'Flight'] : originalPhases;
  const mount = useRef<HTMLDivElement>(null);
  const runner = useRef<Runner | null>(null);
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState(6);
  const [frame, setFrame] = useState(0);
  const [surface, setSurface] = useState('paper');
  const [travel, setTravel] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!mount.current) return;
    let disposed = false;
    setReady(false); setError(''); setFrame(0);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) setPlaying(false);
    createRunner(mount.current, frames, (i) => { if (!disposed) setFrame(i); }, !reduced, isFilm ? videoClip : undefined).then((instance) => {
      if (disposed) { instance.dispose(); return; }
      runner.current = instance; setReady(true);
    }).catch((e) => { if (!disposed) setError(e.message || 'The preview could not load. Please reload to try again.'); });
    return () => { disposed = true; runner.current?.dispose(); runner.current = null; };
  }, [source]);
  useEffect(() => { runner.current?.setPlaying(playing); }, [playing, ready]);
  useEffect(() => { runner.current?.setFps(fps); }, [fps, ready]);
  useEffect(() => { runner.current?.setTravel(travel); }, [travel, ready]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('button, input, a, select')) return;
      if (e.code === 'Space') { e.preventDefault(); setPlaying((p) => !p); }
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault(); setPlaying(false); runner.current?.step(e.code === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  const selectFrame = (i: number) => { setPlaying(false); runner.current?.seek(i); };
  const step = (direction: number) => { setPlaying(false); runner.current?.step(direction); };
  return <main className="studio">
    <header className="masthead">
      <a href="/" className="wordmark" aria-label="Moving stills home"><span className="logo-mark">m<span>↗</span></span> MOVING STILLS</a>
      <span className="edition">AN EXPERIMENT IN CUT-PAPER MOTION</span>
      <a className="download" href={isFilm ? "/running-cycle-video.zip" : "/running-cycle.zip"} download><ArrowDownToLine size={15} /><span>Get the frames</span></a>
    </header>
    <section className="intro">
      <div><span className="study-number">STUDY {isFilm ? '002' : '001'}</span><h1>Never quite still<span>.</span></h1></div>
      <div className="source-options"><p>{isFilm ? 'One filmed stride. Every frame connected.' : 'Six independently generated poses.'}<br />A little grain. A little imperfection.</p><div className="source-switch" role="group" aria-label="Motion source"><button aria-pressed={isFilm} onClick={() => setSource('film')}>From film</button><button aria-pressed={!isFilm} onClick={() => setSource('original')}>Original</button></div></div>
    </section>
    <section className={`stage surface-${surface}`} aria-label="Animated photographic running cutout">
      <div className="stage-meta"><span><i className={ready && playing ? 'status-dot active' : 'status-dot'} />{error ? 'PREVIEW UNAVAILABLE' : ready ? playing ? 'RUNNING CYCLE' : 'FRAME STUDY' : 'LOADING PHOTOGRAPHS'}</span><span>{isFilm ? 'FIG. 02 — FILMED MOTION' : 'FIG. 01 — GENERATED POSES'}</span></div>
      <span className="register top-left" aria-hidden="true">+</span><span className="register top-right" aria-hidden="true">+</span>
      <div ref={mount} className="scene" />
      {error && <div role="alert" className="error">{error}<br /><a href={isFilm ? "/running-cycle-video.zip" : "/running-cycle.zip"} download>Download the PNG frames</a></div>}
      <div className="stage-bottom"><span>↔ &nbsp; DRAG TO REPOSITION</span><span className="frame-readout">{String(frame + 1).padStart(2, '0')} <em>/ {String(frames.length).padStart(2, '0')}</em></span><span>{fps} FRAMES / SECOND</span></div>
      <span className="register bottom-left" aria-hidden="true">+</span><span className="register bottom-right" aria-hidden="true">+</span>
    </section>
    <section className="transport" aria-label="Animation controls">
      <div className="playback">
        <button className="play-button" disabled={!ready} onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause animation' : 'Play animation'}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}<span>{playing ? 'Pause' : 'Play'}</span></button>
        <button className="icon-button" disabled={!ready} onClick={() => step(-1)} aria-label="Previous frame"><ArrowLeft size={17} /></button>
        <button className="icon-button" disabled={!ready} onClick={() => step(1)} aria-label="Next frame"><ArrowRight size={17} /></button>
        <span className="keyboard-hint">SPACE TO {playing ? 'PAUSE' : 'PLAY'}</span>
      </div>
      <div className="speed-control"><label htmlFor="fps">Frame rate</label><input id="fps" type="range" min="1" max="12" step="1" value={fps} onChange={(e) => setFps(Number(e.target.value))} /><output htmlFor="fps">{fps} <span>fps</span></output></div>
      <label className="travel-control"><input type="checkbox" checked={travel} onChange={(e) => setTravel(e.target.checked)} /><span>Travel</span><MoveUpRight size={14} /></label>
      <div className="surfaces" role="group" aria-label="Background"><span>Backdrop</span>{['paper', 'ink', 'check'].map((s) => <button key={s} className={`swatch swatch-${s} ${surface === s ? 'selected' : ''}`} aria-label={`${s === 'check' ? 'Transparency checker' : s} background`} aria-pressed={surface === s} onClick={() => setSurface(s)} />)}</div>
    </section>
    <section className="sequence" aria-label="Individual animation frames">
      <div className="sequence-heading"><h2>The contact sheet</h2><span>{isFilm ? `6 KEY POSES / ${frames.length} FRAMES` : '01—06'} <span className="small-divider">/</span> CLICK A FRAME TO HOLD</span></div>
      <div className="filmstrip">{keyFrames.map((frameIndex, i) => <button key={frames[frameIndex]} disabled={!ready} className={`frame-card ${keyFrames.reduce((active, k, n) => frame >= k ? n : active, 0) === i ? 'current' : ''}`} onClick={() => selectFrame(frameIndex)} aria-label={`View frame ${frameIndex + 1}: ${phases[i]}`} aria-pressed={frame === frameIndex}><div className="frame-top"><span>{String(frameIndex + 1).padStart(2, '0')}</span><span className="frame-dot" /></div><img src={frames[frameIndex]} alt={`Photographic cutout, running pose ${frameIndex + 1}`} draggable={false} /><div className="frame-bottom"><span>{phases[i]}</span><span>↗</span></div></button>)}</div>
    </section>
    <footer><span>{isFilm ? <a href={videoClip.source.url} target="_blank" rel="noreferrer">FILM BY KOOLSHOOTERS / PEXELS ↗</a> : 'PHOTOGRAPHIC CUTOUTS / MOTION STUDIES'}</span><span>Made of moments<span className="footer-asterisk">✳</span></span></footer>
  </main>;
}
